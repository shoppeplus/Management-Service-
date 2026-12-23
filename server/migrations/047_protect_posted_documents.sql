ALTER TABLE sales_orders ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE customers ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}';

CREATE TRIGGER stock_documents_no_posted_update
BEFORE UPDATE ON stock_documents
WHEN OLD.status IN ('posted','received')
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;

CREATE TRIGGER stock_documents_no_posted_delete
BEFORE DELETE ON stock_documents
WHEN OLD.status IN ('posted','received')
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;

CREATE TRIGGER stock_lines_no_posted_insert
BEFORE INSERT ON stock_document_lines
WHEN EXISTS (
  SELECT 1 FROM stock_documents
  WHERE tenant_id = NEW.tenant_id AND id = NEW.document_id AND status IN ('posted','received')
)
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;

CREATE TRIGGER stock_lines_no_posted_update
BEFORE UPDATE ON stock_document_lines
WHEN EXISTS (
  SELECT 1 FROM stock_documents
  WHERE tenant_id = OLD.tenant_id AND id = OLD.document_id AND status IN ('posted','received')
) OR EXISTS (
  SELECT 1 FROM stock_documents
  WHERE tenant_id = NEW.tenant_id AND id = NEW.document_id AND status IN ('posted','received')
)
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;

CREATE TRIGGER stock_lines_no_posted_delete
BEFORE DELETE ON stock_document_lines
WHEN EXISTS (
  SELECT 1 FROM stock_documents
  WHERE tenant_id = OLD.tenant_id AND id = OLD.document_id AND status IN ('posted','received')
)
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;
