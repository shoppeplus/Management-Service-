import { createAsyncDatabase } from '../../lib/async-database.mjs'

export function createAccountsRepository(db) {
  const asyncDb = createAsyncDatabase(db)
  const get = (sql, ...values) => asyncDb.prepare(sql).get(...values)
  const all = (sql, ...values) => asyncDb.prepare(sql).all(...values)
  const run = (sql, ...values) => asyncDb.prepare(sql).run(...values)

  return {
    findIdentity(userId, tenantId) {
      return get(
        `SELECT u.id,u.name,u.role,u.tenant_id,t.name AS company_name,c.email
        FROM users u JOIN tenants t ON t.id=u.tenant_id
        LEFT JOIN account_credentials c ON c.user_id=u.id AND c.tenant_id=u.tenant_id
        WHERE u.id=? AND u.tenant_id=? AND u.active=1`,
        userId,
        tenantId,
      )
    },
    async hasEmail(email) {
      return Boolean(await get('SELECT user_id FROM account_credentials WHERE email=?', email))
    },
    insertAudit({ id, tenantId, actorId, action, entityId, detailsJson, createdAt }) {
      return run(
        'INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at) VALUES(?,?,?,?,?,?,?)',
        id,
        tenantId,
        actorId,
        action,
        entityId,
        detailsJson,
        createdAt,
      )
    },
    insertCredentials({ userId, tenantId, email, passwordHash, createdAt }) {
      return run(
        'INSERT INTO account_credentials(user_id,tenant_id,email,password_hash,created_at,updated_at) VALUES(?,?,?,?,?,?)',
        userId,
        tenantId,
        email,
        passwordHash,
        createdAt,
        createdAt,
      )
    },
    insertLoginEvent({
      id,
      tenantId,
      userId,
      emailHash,
      succeeded,
      remoteAddress,
      userAgent,
      createdAt,
    }) {
      return run(
        `INSERT INTO login_events(
          id,tenant_id,user_id,email_hash,succeeded,remote_address,user_agent,created_at
        ) VALUES(?,?,?,?,?,?,?,?)`,
        id,
        tenantId,
        userId,
        emailHash,
        succeeded,
        remoteAddress,
        userAgent,
        createdAt,
      )
    },
    insertTenant({ id, name, createdAt }) {
      return run(
        'INSERT INTO tenants(id,name,config_json,created_at) VALUES(?,?,?,?)',
        id,
        name,
        '{}',
        createdAt,
      )
    },
    insertUser({ id, tenantId, name, role }) {
      return run(
        'INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)',
        id,
        tenantId,
        name,
        role,
      )
    },
    insertWarehouse({ id, tenantId, createdAt }) {
      return run(
        'INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES(?,?,?,?,?)',
        id,
        tenantId,
        'MAIN',
        'Kho mặc định',
        createdAt,
      )
    },
    insertLocation({ id, tenantId, warehouseId }) {
      return run(
        'INSERT INTO locations(id,tenant_id,warehouse_id,code,name,is_default) VALUES(?,?,?,?,?,1)',
        id,
        tenantId,
        warehouseId,
        'DEFAULT',
        'Vị trí mặc định',
      )
    },
    findLoginAccount(email) {
      return get(
        `SELECT c.password_hash,u.id,u.tenant_id,u.active,u.status,u.locked_until,u.failed_login_count
        FROM account_credentials c JOIN users u ON u.id=c.user_id AND u.tenant_id=c.tenant_id
        WHERE c.email=?`,
        email,
      )
    },
    updateFailedLogin({ failedCount, lockNow, lockedUntil, updatedAt, userId, tenantId }) {
      return run(
        `UPDATE users SET failed_login_count=?,status=CASE WHEN ? THEN 'locked' ELSE status END,
          locked_until=COALESCE(?,locked_until),updated_at=?
        WHERE id=? AND tenant_id=?`,
        failedCount,
        Number(lockNow),
        lockedUntil,
        updatedAt,
        userId,
        tenantId,
      )
    },
    clearLoginFailures({ updatedAt, userId, tenantId }) {
      return run(
        `UPDATE users SET failed_login_count=0,status='active',locked_until=NULL,updated_at=?
        WHERE id=? AND tenant_id=?`,
        updatedAt,
        userId,
        tenantId,
      )
    },
    listLoginEvents(tenantId) {
      return all(
        `SELECT e.id,e.user_id AS userId,u.name AS userName,c.email,e.succeeded,
          e.remote_address AS remoteAddress,e.user_agent AS userAgent,e.created_at AS createdAt
        FROM login_events e
        LEFT JOIN users u ON u.id=e.user_id AND u.tenant_id=e.tenant_id
        LEFT JOIN account_credentials c ON c.user_id=e.user_id AND c.tenant_id=e.tenant_id
        WHERE e.tenant_id=? ORDER BY e.created_at DESC,e.id DESC LIMIT 100`,
        tenantId,
      )
    },
    listUsers({ tenantId, onlineSince, currentTime }) {
      return all(
        `SELECT u.id,u.name,u.role,u.active,c.email,u.last_activity_at AS lastActivityAt,
          CASE WHEN u.active=1 AND u.last_activity_at>=?
            AND EXISTS (
              SELECT 1 FROM access_tokens s
              WHERE s.user_id=u.id AND s.tenant_id=u.tenant_id AND s.expires_at>?
            )
            THEN 1 ELSE 0 END AS isOnline
        FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id AND c.tenant_id=u.tenant_id
        WHERE u.tenant_id=? ORDER BY u.name,u.id`,
        onlineSince,
        currentTime,
        tenantId,
      )
    },
    findUser(userId, tenantId) {
      return get('SELECT id,role FROM users WHERE id=? AND tenant_id=?', userId, tenantId)
    },
    listUserActivity({ tenantId, userId }) {
      return all(
        `SELECT id,kind,action,entity_id AS entityId,details_json AS detailsJson,
          succeeded,created_at AS createdAt,actor_name AS actorName,
          performed_by_target AS performedByTarget
        FROM (
          SELECT l.id,'login' AS kind,
            CASE WHEN succeeded=1 THEN 'login.success' ELSE 'login.failure' END AS action,
            NULL AS entity_id,NULL AS details_json,l.succeeded,l.created_at,
            u.name AS actor_name,1 AS performed_by_target
          FROM login_events l LEFT JOIN users u ON u.id=l.user_id AND u.tenant_id=l.tenant_id
          WHERE l.tenant_id=? AND l.user_id=?
          UNION ALL
          SELECT e.id,'action' AS kind,e.action,e.entity_id,e.details_json,
            NULL AS succeeded,e.created_at,u.name AS actor_name,
            CASE WHEN e.actor_id=? THEN 1 ELSE 0 END AS performed_by_target
          FROM audit_events e LEFT JOIN users u ON u.id=e.actor_id AND u.tenant_id=e.tenant_id
          WHERE e.tenant_id=? AND (e.actor_id=? OR e.entity_id=?)
        )
        ORDER BY createdAt DESC,id DESC LIMIT 100`,
        tenantId,
        userId,
        userId,
        tenantId,
        userId,
        userId,
      )
    },
    findManagedUser(userId, tenantId) {
      return get(
        `SELECT u.id,u.role,c.email FROM users u
        LEFT JOIN account_credentials c ON c.user_id=u.id AND c.tenant_id=u.tenant_id
        WHERE u.id=? AND u.tenant_id=?`,
        userId,
        tenantId,
      )
    },
    findCredentialUser(email) {
      return get('SELECT user_id FROM account_credentials WHERE email=?', email)
    },
    insertPermissionOverride({ tenantId, userId, permission, granted, actorId, updatedAt }) {
      return run(
        `INSERT INTO user_permission_overrides(
          tenant_id,user_id,permission,granted,updated_by,updated_at
        ) VALUES(?,?,?,?,?,?)
        ON CONFLICT(tenant_id,user_id,permission) DO UPDATE SET
          granted=excluded.granted,updated_by=excluded.updated_by,updated_at=excluded.updated_at`,
        tenantId,
        userId,
        permission,
        granted,
        actorId,
        updatedAt,
      )
    },
    removePermissionOverride(tenantId, userId, permission) {
      return run(
        'DELETE FROM user_permission_overrides WHERE tenant_id=? AND user_id=? AND permission=?',
        tenantId,
        userId,
        permission,
      )
    },
    removePermissionOverrides(tenantId, userId) {
      return run(
        'DELETE FROM user_permission_overrides WHERE tenant_id=? AND user_id=?',
        tenantId,
        userId,
      )
    },
    deleteAccessTokens(tenantId, userId) {
      return run('DELETE FROM access_tokens WHERE user_id=? AND tenant_id=?', userId, tenantId)
    },
    updateManagedUser({ userId, tenantId, name, role, active, updatedAt }) {
      const activeValue = active === undefined ? null : Number(active)
      return run(
        `UPDATE users SET name=COALESCE(?,name),role=COALESCE(?,role),active=COALESCE(?,active),
          status=CASE WHEN ?=1 THEN 'active' WHEN ?=0 THEN 'inactive' ELSE status END,
          failed_login_count=CASE WHEN ?=1 THEN 0 ELSE failed_login_count END,
          locked_until=CASE WHEN ?=1 THEN NULL ELSE locked_until END,
          updated_at=?
        WHERE id=? AND tenant_id=?`,
        name ?? null,
        role ?? null,
        activeValue,
        activeValue,
        activeValue,
        activeValue,
        activeValue,
        updatedAt,
        userId,
        tenantId,
      )
    },
    updateCredentialEmail({ userId, tenantId, email, updatedAt }) {
      return run(
        'UPDATE account_credentials SET email=?,updated_at=? WHERE user_id=? AND tenant_id=?',
        email,
        updatedAt,
        userId,
        tenantId,
      )
    },
    findPasswordCredential(userId, tenantId) {
      return get(
        'SELECT password_hash FROM account_credentials WHERE user_id=? AND tenant_id=?',
        userId,
        tenantId,
      )
    },
    setPassword({ userId, tenantId, passwordHash, updatedAt }) {
      return run(
        'UPDATE account_credentials SET password_hash=?,updated_at=? WHERE user_id=? AND tenant_id=?',
        passwordHash,
        updatedAt,
        userId,
        tenantId,
      )
    },
    changePassword({ userId, tenantId, passwordHash, previousHash, updatedAt }) {
      return run(
        'UPDATE account_credentials SET password_hash=?,updated_at=? WHERE user_id=? AND tenant_id=? AND password_hash=?',
        passwordHash,
        updatedAt,
        userId,
        tenantId,
        previousHash,
      )
    },
  }
}
