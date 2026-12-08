import { describe, expect, it, vi } from 'vitest'
import { createConnectionCommands } from './connection-commands.mjs'

describe('Telegram connection commands', () => {
  it('allows a sync without an optional request ID', async () => {
    const actor = { tenantId: 'tenant-1', userId: 'user-1', role: 'owner' }
    const db = { exec: vi.fn() }
    const inboxSnapshot = vi.fn(() => ({
      connections: [{ id: 'connection-1' }],
      conversations: [],
    }))
    const telegramApi = vi.fn(async () => [])
    const commands = createConnectionCommands({
      inboxSnapshot,
      requirePermission: vi.fn(),
      get: vi.fn(() => ({ id: 'connection-1', provider_cursor: 0 })),
      run: vi.fn(),
      stamp: () => '2025-01-01T00:00:00.000Z',
      telegramApi,
      db,
    })

    await expect(commands.syncConnection(actor, 'connection-1')).resolves.toMatchObject({
      importedMessages: 0,
    })

    expect(telegramApi).toHaveBeenCalledWith(
      actor,
      'getUpdates',
      expect.objectContaining({ offset: 1 }),
    )
    expect(db.exec).toHaveBeenNthCalledWith(1, 'BEGIN IMMEDIATE')
    expect(db.exec).toHaveBeenNthCalledWith(2, 'COMMIT')
  })
})
