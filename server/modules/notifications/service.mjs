import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { actorSchema, readSchema, listQuery, id, preferencesSchema, parse } from './schema.mjs'
import { atomicNotificationAsync, repository, notifyUsersAsync } from './repository.mjs'
import { refreshAlerts } from './alerts.mjs'
export {
  notifyImportAsync,
  notifyOrderAsync,
  notifyOrderShortageAsync,
  trackSync,
} from './events.mjs'
export { recordExpiryAsync } from './expiry.mjs'

export function createNotificationService(db) {
  const asyncDb = createAsyncDatabase(db)
  const atomic = (work) => atomicNotificationAsync(db, work)
  async function current(input, executor = asyncDb) {
    const actor = parse(actorSchema, input)
    const user = await executor
      .prepare("SELECT role FROM users WHERE tenant_id=? AND id=? AND active=1 AND status='active'")
      .get(actor.tenantId, actor.userId)
    if (!user) throw new DomainError(403, 'FORBIDDEN', 'Tài khoản không hoạt động.')
    return { ...actor, role: user.role }
  }
  const forUser = async (actor, executor = asyncDb) =>
    repository(executor, await current(actor, executor))
  return {
    notifyUsers: (input) => notifyUsersAsync(db, input),
    async list(input, query = {}) {
      const actor = await current(input)
      const { limit } = parse(listQuery, query)
      return atomic(async (tx) => {
        await refreshAlerts(tx, actor)
        return repository(tx, actor).list(limit)
      })
    },
    async read(actor, key, input) {
      return (await forUser(actor)).read(parse(id, key), parse(readSchema, input).isRead)
    },
    async hide(actor, key) {
      return (await forUser(actor)).hide(parse(id, key))
    },
    async hideAll(actor) {
      return (await forUser(actor)).hideAll()
    },
    async readAll(actor) {
      return (await forUser(actor)).readAll()
    },
    async preferences(actor) {
      return { preferences: await (await forUser(actor)).preferences() }
    },
    async savePreferences(actor, input) {
      const { preferences } = parse(preferencesSchema, input)
      return atomic(async (tx) => (await forUser(actor, tx)).savePreferences(preferences))
    },
  }
}
