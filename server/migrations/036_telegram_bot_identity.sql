ALTER TABLE channel_connections ADD COLUMN telegram_bot_id INTEGER
  CHECK(telegram_bot_id IS NULL OR (channel='telegram' AND telegram_bot_id > 0));

CREATE UNIQUE INDEX telegram_bot_per_tenant
  ON channel_connections(tenant_id,telegram_bot_id);
CREATE UNIQUE INDEX connected_telegram_bot_owner
  ON channel_connections(telegram_bot_id)
  WHERE telegram_bot_id IS NOT NULL AND status='connected';

-- Old connections identify a bot by its mutable username. Require a verified link.
UPDATE channel_connections SET status='disconnected'
WHERE channel='telegram' AND status='connected' AND telegram_bot_id IS NULL;
