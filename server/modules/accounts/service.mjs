import { randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  permissionsForUserAsync,
} from '../../access-control.mjs'
import {
  ACCOUNT_ROLES,
  changePasswordSchema,
  createUserSchema,
  loginSchema,
  parseAccountPayload,
  registerOwnerSchema,
  resetUserPasswordSchema,
  updateUserPermissionsSchema,
  updateUserSchema,
} from './schema.mjs'
import { createAccountsQueries } from './queries.mjs'
import { createAccountsRepository } from './repository.mjs'
import { hashPassword, verifyPassword } from './passwords.mjs'
const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}
const hasControls = (value) =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 || code === 127
  })
const text = (value, label, min = 2, max = 200) => {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.length > max ||
    hasControls(value)
  )
    fail(422, 'INVALID_INPUT', `${label} cần ${min}–${max} ký tự hợp lệ.`)
  return value.trim()
}
const emailAddress = (value) => {
  const email = text(value, 'Email', 3, 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(422, 'INVALID_INPUT', 'Email không hợp lệ.')
  return email
}
const passwordValue = (value) => {
  if (
    typeof value !== 'string' ||
    value.length < 10 ||
    value.length > 128 ||
    !value.trim() ||
    hasControls(value)
  )
    fail(422, 'INVALID_PASSWORD', 'Mật khẩu cần từ 10 đến 128 ký tự.')
  return value
}
export function createAccounts(db, { now = () => new Date() } = {}) {
  const asyncDb = createAsyncDatabase(db)
  const repository = createAccountsRepository(asyncDb)
  const queries = createAccountsQueries({
    db: asyncDb,
    repository,
    createRepository: createAccountsRepository,
    now,
    fail,
    permissionsForUser: permissionsForUserAsync,
    allPermissions: ALL_PERMISSIONS,
    defaults: DEFAULT_ROLE_PERMISSIONS,
  })
  const { identity, requireManager } = queries
  const availableEmail = async (repo, email) => {
    if (await repo.hasEmail(email))
      fail(409, 'EMAIL_IN_USE', 'Email này đã được đăng ký. Hãy đăng nhập hoặc dùng email khác.')
  }
  const audit = (repo, actor, action, entityId, details) =>
    repo.insertAudit({
      id: randomUUID(),
      tenantId: actor.tenantId,
      actorId: actor.userId,
      action,
      entityId,
      detailsJson: JSON.stringify(details),
      createdAt: now().toISOString(),
    })
  const createCredentials = (repo, userId, tenantId, email, hash, createdAt) =>
    repo.insertCredentials({ userId, tenantId, email, passwordHash: hash, createdAt })
  return {
    identity: (actor) => identity(actor),
    async register(input) {
      if (process.env.ALLOW_PUBLIC_REGISTRATION === 'false')
        fail(403, 'REGISTRATION_DISABLED', 'Chức năng tự đăng ký tài khoản hiện đang tắt.')
      const payload = parseAccountPayload(registerOwnerSchema, input)
      const companyName = text(payload.companyName, 'Tên doanh nghiệp')
      const name = text(payload.name, 'Tên người dùng')
      const email = emailAddress(payload.email)
      const password = passwordValue(payload.password)
      await availableEmail(repository, email)
      const hash = await hashPassword(password)
      return asyncDb.transaction(async (tx) => {
        const txRepo = createAccountsRepository(tx)
        await availableEmail(txRepo, email)
        const stamp = now().toISOString()
        const tenantId = randomUUID()
        const userId = randomUUID()
        const warehouseId = randomUUID()
        const locationId = randomUUID()
        await txRepo.insertTenant({ id: tenantId, name: companyName, createdAt: stamp })
        await txRepo.insertUser({ id: userId, tenantId, name, role: 'owner' })
        await createCredentials(txRepo, userId, tenantId, email, hash, stamp)
        await txRepo.insertWarehouse({ id: warehouseId, tenantId, createdAt: stamp })
        await txRepo.insertLocation({ id: locationId, tenantId, warehouseId })
        const actor = { userId, tenantId, role: 'owner' }
        await audit(txRepo, actor, 'account.register', userId, { warehouseId })
        return identity(actor, tx)
      })
    },
    async login(input, context) {
      const payload = parseAccountPayload(loginSchema, input)
      const email = emailAddress(payload.email)
      if (typeof payload.password !== 'string' || payload.password.length > 128)
        fail(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.')
      const row = await repository.findLoginAccount(email)
      const current = now()
      const isLocked =
        row &&
        row.status === 'locked' &&
        (!row.locked_until || Date.parse(row.locked_until) > current.getTime())
      const valid = await verifyPassword(payload.password, row?.password_hash)
      if (!row || !valid || !row.active || isLocked) {
        if (row && !isLocked) {
          const nextFailures = Number(row.failed_login_count || 0) + 1
          const lockNow = nextFailures >= 5
          await repository.updateFailedLogin({
            failedCount: nextFailures,
            lockNow,
            lockedUntil: lockNow
              ? new Date(current.getTime() + 15 * 60 * 1000).toISOString()
              : null,
            updatedAt: current.toISOString(),
            userId: row.id,
            tenantId: row.tenant_id,
          })
        }
        await queries.recordLogin(email, row, false, context)
        fail(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.')
      }
      if (row.failed_login_count > 0 || row.status === 'locked' || row.locked_until)
        await repository.clearLoginFailures({
          updatedAt: current.toISOString(),
          userId: row.id,
          tenantId: row.tenant_id,
        })
      await queries.recordLogin(email, row, true, context)
      return identity({ userId: row.id, tenantId: row.tenant_id })
    },
    loginEvents: queries.loginEvents,
    permissionCatalog: queries.permissionCatalog,
    listUsers: queries.listUsers,
    userActivity: queries.userActivity,
    async updateUserPermissions(actor, userId, input) {
      const payload = parseAccountPayload(updateUserPermissionsSchema, input)
      return asyncDb.transaction(async (tx) => {
        const txRepo = createAccountsRepository(tx)
        const current = await requireManager(actor, tx)
        const target = await txRepo.findUser(userId, current.tenant.id)
        if (!target) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong doanh nghiệp.')
        if (
          target.id === current.user.id ||
          target.role === 'owner' ||
          (current.user.role === 'admin' && target.role === 'admin')
        )
          fail(403, 'FORBIDDEN', 'Không được thay đổi quyền truy cập cho tài khoản này.')
        const stamp = now().toISOString()
        for (const override of payload.overrides) {
          if (override.granted === null)
            await txRepo.removePermissionOverride(current.tenant.id, userId, override.permission)
          else
            await txRepo.insertPermissionOverride({
              tenantId: current.tenant.id,
              userId,
              permission: override.permission,
              granted: Number(override.granted),
              actorId: current.user.id,
              updatedAt: stamp,
            })
        }
        await txRepo.deleteAccessTokens(current.tenant.id, userId)
        await audit(txRepo, current.actor, 'account.user.permissions.update', userId, {
          overrides: payload.overrides,
        })
        return {
          updated: true,
          permissions: await permissionsForUserAsync(tx, current.tenant.id, userId, target.role),
        }
      })
    },
    async createUser(actor, input) {
      const current = await requireManager(actor)
      const payload = parseAccountPayload(createUserSchema, input)
      const name = text(payload.name, 'Tên nhân viên')
      const email = emailAddress(payload.email)
      const password = passwordValue(payload.password)
      if (
        !ACCOUNT_ROLES.includes(payload.role) ||
        (current.user.role === 'admin' && payload.role === 'admin')
      )
        fail(403, 'FORBIDDEN', 'Bạn không được cấp vai trò này.')
      await availableEmail(repository, email)
      const hash = await hashPassword(password)
      return asyncDb.transaction(async (tx) => {
        const txRepo = createAccountsRepository(tx)
        const manager = await requireManager(actor, tx)
        if (manager.user.role === 'admin' && payload.role === 'admin')
          fail(403, 'FORBIDDEN', 'Bạn không được cấp vai trò này.')
        await availableEmail(txRepo, email)
        const stamp = now().toISOString()
        const userId = randomUUID()
        await txRepo.insertUser({
          id: userId,
          tenantId: manager.tenant.id,
          name,
          role: payload.role,
        })
        await createCredentials(txRepo, userId, manager.tenant.id, email, hash, stamp)
        await audit(txRepo, manager.actor, 'account.user.create', userId, { role: payload.role })
        return { user: { id: userId, name, email, role: payload.role, active: true } }
      })
    },
    async updateUser(actor, userId, input) {
      const payload = parseAccountPayload(updateUserSchema, input)
      if (!Object.keys(payload).length)
        fail(422, 'INVALID_INPUT', 'Chọn thông tin, vai trò hoặc trạng thái cần cập nhật.')
      const name = payload.name === undefined ? undefined : text(payload.name, 'Tên người dùng')
      const email = payload.email === undefined ? undefined : emailAddress(payload.email)
      if (payload.role !== undefined && !ACCOUNT_ROLES.includes(payload.role))
        fail(422, 'INVALID_INPUT', 'Vai trò không hợp lệ.')
      return asyncDb.transaction(async (tx) => {
        const txRepo = createAccountsRepository(tx)
        const current = await requireManager(actor, tx)
        const target = await txRepo.findManagedUser(userId, current.tenant.id)
        if (!target) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong doanh nghiệp.')
        if (
          target.id === current.user.id ||
          target.role === 'owner' ||
          (current.user.role === 'admin' && (target.role === 'admin' || payload.role === 'admin'))
        )
          fail(403, 'FORBIDDEN', 'Không được thay đổi tài khoản hoặc vai trò này.')
        if (email !== undefined && email !== target.email) {
          const existing = await txRepo.findCredentialUser(email)
          if (existing && existing.user_id !== target.id)
            fail(409, 'EMAIL_IN_USE', 'Email này đã được đăng ký. Hãy dùng email khác.')
          if (!target.email)
            fail(409, 'CREDENTIALS_NOT_FOUND', 'Tài khoản này chưa có thông tin đăng nhập.')
        }
        await txRepo.updateManagedUser({
          userId,
          tenantId: current.tenant.id,
          name,
          role: payload.role,
          active: payload.active,
          updatedAt: now().toISOString(),
        })
        if (email !== undefined && email !== target.email)
          await txRepo.updateCredentialEmail({
            userId,
            tenantId: current.tenant.id,
            email,
            updatedAt: now().toISOString(),
          })
        if (payload.role !== undefined && payload.role !== target.role)
          await txRepo.removePermissionOverrides(current.tenant.id, userId)
        if (
          payload.role !== undefined ||
          payload.active !== undefined ||
          (email !== undefined && email !== target.email)
        )
          await txRepo.deleteAccessTokens(current.tenant.id, userId)
        await audit(txRepo, current.actor, 'account.user.update', userId, {
          changedFields: Object.keys(payload),
        })
        return { updated: true }
      })
    },
    async resetUserPassword(actor, userId, input) {
      const payload = parseAccountPayload(resetUserPasswordSchema, input)
      const password = passwordValue(payload.password)
      const current = await requireManager(actor)
      const initialTarget = await repository.findUser(userId, current.tenant.id)
      if (!initialTarget) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong doanh nghiệp.')
      if (
        initialTarget.id === current.user.id ||
        initialTarget.role === 'owner' ||
        (current.user.role === 'admin' && initialTarget.role === 'admin')
      )
        fail(403, 'FORBIDDEN', 'Không được đặt lại mật khẩu cho tài khoản này.')
      const hash = await hashPassword(password)
      return asyncDb.transaction(async (tx) => {
        const txRepo = createAccountsRepository(tx)
        const manager = await requireManager(actor, tx)
        const target = await txRepo.findUser(userId, manager.tenant.id)
        if (!target) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong doanh nghiệp.')
        if (
          target.id === manager.user.id ||
          target.role === 'owner' ||
          (manager.user.role === 'admin' && target.role === 'admin')
        )
          fail(403, 'FORBIDDEN', 'Không được đặt lại mật khẩu cho tài khoản này.')
        const updated = await txRepo.setPassword({
          userId,
          tenantId: manager.tenant.id,
          passwordHash: hash,
          updatedAt: now().toISOString(),
        })
        if (Number(updated.changes) !== 1)
          fail(409, 'CREDENTIALS_NOT_FOUND', 'Tài khoản chưa có thông tin đăng nhập để đặt lại.')
        await txRepo.deleteAccessTokens(manager.tenant.id, userId)
        await audit(txRepo, manager.actor, 'account.user.password.reset', userId, {})
        return { reset: true }
      })
    },
    async changePassword(actor, input) {
      const payload = parseAccountPayload(changePasswordSchema, input)
      if (payload.currentPassword.length > 128)
        fail(422, 'INVALID_CURRENT_PASSWORD', 'Mật khẩu hiện tại không đúng.')
      const current = await identity(actor)
      const credential = await repository.findPasswordCredential(current.user.id, current.tenant.id)
      if (!credential || !(await verifyPassword(payload.currentPassword, credential.password_hash)))
        fail(422, 'INVALID_CURRENT_PASSWORD', 'Mật khẩu hiện tại không đúng.')
      const newPassword = passwordValue(payload.newPassword)
      if (await verifyPassword(newPassword, credential.password_hash))
        fail(422, 'PASSWORD_UNCHANGED', 'Mật khẩu mới phải khác mật khẩu hiện tại.')
      const hash = await hashPassword(newPassword)
      return asyncDb.transaction(async (tx) => {
        const txRepo = createAccountsRepository(tx)
        const verified = await identity(actor, tx)
        const updated = await txRepo.changePassword({
          userId: current.user.id,
          tenantId: current.tenant.id,
          passwordHash: hash,
          previousHash: credential.password_hash,
          updatedAt: now().toISOString(),
        })
        if (Number(updated.changes) !== 1)
          fail(409, 'CREDENTIALS_CHANGED', 'Thông tin đăng nhập vừa được cập nhật. Hãy thử lại.')
        await txRepo.deleteAccessTokens(verified.tenant.id, verified.user.id)
        await audit(txRepo, verified.actor, 'account.password.change', verified.user.id, {})
        return { changed: true }
      })
    },
  }
}
