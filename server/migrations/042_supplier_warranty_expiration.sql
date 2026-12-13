ALTER TABLE stock_document_lines ADD COLUMN supplier_warranty_ends_at TEXT;
ALTER TABLE stock_lots ADD COLUMN supplier_warranty_ends_at TEXT;
ALTER TABLE serials ADD COLUMN supplier_warranty_ends_at TEXT;
