ALTER TABLE messages
  ADD COLUMN delivery_status TEXT NOT NULL DEFAULT 'sent'
  CHECK(delivery_status IN ('pending','sent','failed'));
