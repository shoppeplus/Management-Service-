DROP TRIGGER IF EXISTS ai_inbox_queue_incoming;

UPDATE ai_inbox_settings
SET enabled=0,sla_seconds=0,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now');

UPDATE ai_inbox_jobs
SET status='suppressed',
  last_error='Automatic AI replies were disabled.',
  updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE status IN ('pending','processing');
