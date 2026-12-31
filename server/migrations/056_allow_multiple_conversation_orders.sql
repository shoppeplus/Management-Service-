DROP INDEX IF EXISTS sales_order_external_reference;
CREATE UNIQUE INDEX sales_order_external_reference
  ON sales_orders(tenant_id,reference)
  WHERE reference<>'' AND substr(reference,1,13)<>'conversation:';
