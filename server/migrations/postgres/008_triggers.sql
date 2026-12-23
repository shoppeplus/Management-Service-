CREATE FUNCTION reject_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Record is immutable' USING ERRCODE='23514';
END;
$$;

CREATE TRIGGER ledger_immutable BEFORE UPDATE OR DELETE ON ledger
  FOR EACH ROW EXECUTE FUNCTION reject_immutable();
CREATE TRIGGER audit_events_immutable BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION reject_immutable();
CREATE TRIGGER accounting_journals_immutable BEFORE UPDATE OR DELETE ON accounting_journals
  FOR EACH ROW EXECUTE FUNCTION reject_immutable();
CREATE TRIGGER accounting_journal_lines_immutable BEFORE UPDATE OR DELETE ON accounting_journal_lines
  FOR EACH ROW EXECUTE FUNCTION reject_immutable();
CREATE TRIGGER ai_inbox_events_immutable BEFORE UPDATE OR DELETE ON ai_inbox_events
  FOR EACH ROW EXECUTE FUNCTION reject_immutable();
CREATE TRIGGER stock_lot_movements_immutable BEFORE UPDATE OR DELETE ON stock_lot_movements
  FOR EACH ROW EXECUTE FUNCTION reject_immutable();

CREATE TRIGGER stock_documents_immutable BEFORE UPDATE OR DELETE ON stock_documents
  FOR EACH ROW WHEN (OLD.status IN ('posted','received')) EXECUTE FUNCTION reject_immutable();

CREATE FUNCTION protect_posted_line() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND EXISTS (
    SELECT 1 FROM stock_documents WHERE tenant_id=OLD.tenant_id AND id=OLD.document_id AND status IN ('posted','received')
  ) THEN RAISE EXCEPTION 'Posted line is immutable' USING ERRCODE='23514'; END IF;
  IF TG_OP <> 'DELETE' AND EXISTS (
    SELECT 1 FROM stock_documents WHERE tenant_id=NEW.tenant_id AND id=NEW.document_id AND status IN ('posted','received')
  ) THEN RAISE EXCEPTION 'Posted line is immutable' USING ERRCODE='23514'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER stock_lines_immutable BEFORE INSERT OR UPDATE OR DELETE ON stock_document_lines
  FOR EACH ROW EXECUTE FUNCTION protect_posted_line();

CREATE FUNCTION ai_inbox_pause_on_claim() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE ai_inbox_jobs
  SET status='suppressed',
      last_error='Conversation handed over to a human.',
      updated_at=to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  WHERE tenant_id=NEW.tenant_id
    AND conversation_id=NEW.conversation_id
    AND status IN ('pending','processing');
  RETURN NEW;
END;
$$;
CREATE TRIGGER ai_inbox_pause_on_claim AFTER INSERT OR UPDATE ON ai_inbox_claims
  FOR EACH ROW EXECUTE FUNCTION ai_inbox_pause_on_claim();

CREATE FUNCTION ai_inbox_pause_on_handover_tag() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT (EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(NEW.tags_json::jsonb)
  WHERE lower(value)=lower('Ngắt chuỗi')
)) THEN RETURN NEW; END IF;
  INSERT INTO ai_inbox_claims(
    tenant_id,conversation_id,user_id,claimed_at,reason
  )
  SELECT NEW.tenant_id,NEW.id,
    COALESCE(
      NEW.assignee_id,
      (SELECT id FROM users
       WHERE tenant_id=NEW.tenant_id AND role IN ('owner','admin') AND active=1
       ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END,id LIMIT 1)
    ),
    to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'tag'
  WHERE COALESCE(
    NEW.assignee_id,
    (SELECT id FROM users
     WHERE tenant_id=NEW.tenant_id AND role IN ('owner','admin') AND active=1
     ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END,id LIMIT 1)
  ) IS NOT NULL ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER ai_inbox_pause_on_handover_tag AFTER UPDATE OF tags_json ON conversations
  FOR EACH ROW EXECUTE FUNCTION ai_inbox_pause_on_handover_tag();

CREATE FUNCTION ai_inbox_release_handover_tag() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT (NOT EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(NEW.tags_json::jsonb)
  WHERE lower(value)=lower('Ngắt chuỗi')
)) THEN RETURN NEW; END IF;
  DELETE FROM ai_inbox_claims
  WHERE tenant_id=NEW.tenant_id
    AND conversation_id=NEW.id
    AND reason='tag';
  RETURN NEW;
END;
$$;
CREATE TRIGGER ai_inbox_release_handover_tag AFTER UPDATE OF tags_json ON conversations
  FOR EACH ROW EXECUTE FUNCTION ai_inbox_release_handover_tag();

CREATE FUNCTION ai_inbox_queue_incoming() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT (NEW.type='incoming') THEN RETURN NEW; END IF;
  UPDATE ai_inbox_jobs
  SET status='suppressed',
      last_error='A newer customer message arrived.',
      updated_at=NEW.created_at
  WHERE tenant_id=NEW.tenant_id
    AND conversation_id=NEW.conversation_id
    AND status='processing';

  UPDATE ai_inbox_jobs
  SET source_message_id=NEW.id,
      due_at=to_char((NEW.created_at::timestamptz + interval '5 seconds') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      attempts=0,
      last_error='',
      updated_at=NEW.created_at
  WHERE tenant_id=NEW.tenant_id
    AND conversation_id=NEW.conversation_id
    AND status='pending'
    AND EXISTS (
      SELECT 1
      FROM ai_inbox_settings settings
      JOIN ai_inbox_conversation_settings conversation_settings
        ON conversation_settings.tenant_id=settings.tenant_id
      WHERE settings.tenant_id=NEW.tenant_id
        AND settings.mode='auto_reply'
        AND conversation_settings.conversation_id=NEW.conversation_id
        AND conversation_settings.enabled=1
    )
    AND NOT EXISTS (
      SELECT 1 FROM ai_inbox_claims claims
      WHERE claims.tenant_id=NEW.tenant_id
        AND claims.conversation_id=NEW.conversation_id
    );

  INSERT INTO ai_inbox_jobs(
    id,tenant_id,conversation_id,source_message_id,due_at,status,created_at,updated_at
  )
  SELECT gen_random_uuid()::text,NEW.tenant_id,NEW.conversation_id,NEW.id,
    to_char((NEW.created_at::timestamptz + interval '5 seconds') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'pending',NEW.created_at,NEW.created_at
  WHERE EXISTS (
    SELECT 1
    FROM ai_inbox_settings settings
    JOIN ai_inbox_conversation_settings conversation_settings
      ON conversation_settings.tenant_id=settings.tenant_id
    WHERE settings.tenant_id=NEW.tenant_id
      AND settings.mode='auto_reply'
      AND conversation_settings.conversation_id=NEW.conversation_id
      AND conversation_settings.enabled=1
  )
    AND NOT EXISTS (
      SELECT 1 FROM ai_inbox_claims claims
      WHERE claims.tenant_id=NEW.tenant_id
        AND claims.conversation_id=NEW.conversation_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM ai_inbox_jobs jobs
      WHERE jobs.tenant_id=NEW.tenant_id
        AND jobs.conversation_id=NEW.conversation_id
        AND jobs.status='pending'
    );
  RETURN NEW;
END;
$$;
CREATE TRIGGER ai_inbox_queue_incoming AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION ai_inbox_queue_incoming();
