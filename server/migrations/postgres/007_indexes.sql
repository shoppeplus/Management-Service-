CREATE UNIQUE INDEX one_default_location ON locations(tenant_id,warehouse_id) WHERE is_default = 1;
CREATE INDEX ledger_tenant_created ON ledger(tenant_id,sequence);
CREATE INDEX ledger_balance ON ledger(tenant_id,warehouse_id,sku_id,sequence);
CREATE INDEX purchase_orders_tenant_status ON purchase_orders(tenant_id,status);
CREATE INDEX purchase_receipts_order_line ON purchase_receipt_lines(tenant_id,purchase_order_line_id);
CREATE UNIQUE INDEX sales_order_external_reference ON sales_orders(tenant_id,reference) WHERE reference<>'';
CREATE INDEX sales_orders_tenant_status ON sales_orders(tenant_id,status,created_at);
CREATE INDEX sales_order_returns_order ON sales_order_returns(tenant_id,sales_order_id);
CREATE INDEX sales_order_return_lines_line ON sales_order_return_lines(tenant_id,sales_order_line_id);
CREATE INDEX account_credentials_tenant ON account_credentials(tenant_id,user_id);
CREATE INDEX login_events_tenant_created
  ON login_events(tenant_id,created_at DESC);
CREATE UNIQUE INDEX customers_tenant_email
  ON customers(tenant_id,lower(email)) WHERE email<>'';
CREATE UNIQUE INDEX customers_tenant_phone
  ON customers(tenant_id,phone_normalized) WHERE phone_normalized<>'';
CREATE INDEX customers_tenant_name ON customers(tenant_id,lower(name));
CREATE INDEX conversations_tenant_activity
  ON conversations(tenant_id,last_message_at DESC,id);
CREATE INDEX conversations_tenant_assignee
  ON conversations(tenant_id,assignee_id,status);
CREATE INDEX messages_conversation_time
  ON messages(tenant_id,conversation_id,sent_at,id);
CREATE INDEX customer_notes_customer_time
  ON customer_notes(tenant_id,customer_id,created_at DESC);
CREATE INDEX sales_order_context_customer
  ON sales_order_contexts(tenant_id,customer_id,created_at DESC);
CREATE UNIQUE INDEX shipments_active_order
  ON shipments(tenant_id,sales_order_id)
  WHERE status<>'cancelled';
CREATE INDEX shipments_tenant_status
  ON shipments(tenant_id,status,created_at DESC);
CREATE INDEX shipment_events_history
  ON shipment_events(tenant_id,shipment_id,created_at,id);
CREATE INDEX tickets_tenant_status
  ON tickets(tenant_id,status,priority,due_at);
CREATE INDEX ticket_comments_history
  ON ticket_comments(tenant_id,ticket_id,created_at,id);
CREATE INDEX market_research_tenant_history
  ON market_research_runs(tenant_id,created_at DESC,id);
CREATE INDEX audit_events_actor_activity
  ON audit_events(tenant_id,actor_id,created_at DESC);
CREATE INDEX login_events_user_activity
  ON login_events(tenant_id,user_id,created_at DESC);
CREATE INDEX accounting_journals_tenant_date
  ON accounting_journals(tenant_id,entry_date DESC,number DESC);
CREATE INDEX accounting_journal_lines_account
  ON accounting_journal_lines(tenant_id,account_id,journal_id);
CREATE INDEX stock_restock_requests_tenant_status
  ON stock_restock_requests(tenant_id,status,created_at DESC);
CREATE INDEX stock_restock_request_lines_request
  ON stock_restock_request_lines(tenant_id,request_id,line_number);
CREATE INDEX purchase_orders_restock_request
  ON purchase_orders(tenant_id,restock_request_id);
CREATE INDEX user_assignments_tenant_leader
  ON user_assignments(tenant_id,leader_id);
CREATE INDEX user_product_scopes_tenant_category
  ON user_product_scopes(tenant_id,lower(category));
CREATE INDEX work_jobs_tenant_assignee_status
  ON work_jobs(tenant_id,assignee_id,status);
CREATE INDEX work_jobs_tenant_category
  ON work_jobs(tenant_id,lower(category));
CREATE INDEX idx_tiktokshop_accounts_tenant_name
  ON tiktokshop_accounts(tenant_id, lower(account_name));
CREATE INDEX ai_inbox_jobs_due ON ai_inbox_jobs(tenant_id,status,due_at);
CREATE INDEX ai_inbox_escalations_leader
  ON ai_inbox_escalations(tenant_id,leader_id,status,created_at);
CREATE INDEX ai_inbox_escalations_member
  ON ai_inbox_escalations(tenant_id,member_id,status,created_at);
CREATE INDEX ai_inbox_events_conversation
  ON ai_inbox_events(tenant_id,conversation_id,created_at);
CREATE INDEX employee_plans_tenant_period
  ON employee_plans(tenant_id,period_type,period_start);
CREATE INDEX employee_plan_jobs_tenant_plan
  ON employee_plan_jobs(tenant_id,plan_id);
CREATE INDEX idx_tiktokshop_categories_tenant_category
  ON tiktokshop_account_categories(tenant_id,lower(category));
CREATE INDEX idx_tiktokshop_assignments_tenant_user
  ON tiktokshop_user_assignments(tenant_id,user_id);
CREATE INDEX idx_conversations_tenant_shop
  ON conversations(tenant_id,shop_id);
CREATE INDEX idx_tiktokshop_products_tenant_sku
  ON tiktokshop_product_assignments(tenant_id,sku_id);
CREATE INDEX idx_sales_order_shop_sources_tenant_shop
  ON sales_order_shop_sources(tenant_id,shop_id);
CREATE INDEX idx_tiktokshop_catalog_products_tenant_shop_status
  ON tiktokshop_catalog_products(tenant_id,shop_id,status);
CREATE UNIQUE INDEX idx_tiktokshop_catalog_skus_tenant_shop_internal
  ON tiktokshop_catalog_skus(tenant_id,shop_id,internal_sku_id)
  WHERE internal_sku_id IS NOT NULL;
CREATE INDEX idx_tiktokshop_catalog_skus_tenant_shop_seller_sku
  ON tiktokshop_catalog_skus(tenant_id,shop_id,lower(seller_sku));
CREATE INDEX idx_tiktokshop_order_imports_tenant_order
  ON tiktokshop_order_imports(tenant_id,sales_order_id);
CREATE INDEX idx_ai_inbox_conversation_settings_enabled
  ON ai_inbox_conversation_settings(tenant_id,enabled,conversation_id);
CREATE INDEX idx_facebook_pages_tenant_name
  ON facebook_pages(tenant_id,lower(account_name));
CREATE INDEX customer_profiles_potential
  ON customer_profiles(tenant_id,potential_status);
CREATE INDEX channel_connection_categories_tenant_category
  ON channel_connection_categories(tenant_id,lower(category));
CREATE INDEX channel_lead_allocations_tenant_leader
  ON channel_lead_allocations(tenant_id,leader_id,connection_id);
CREATE INDEX channel_sale_assignments_tenant_sale
  ON channel_sale_assignments(tenant_id,sale_id,connection_id);
CREATE UNIQUE INDEX telegram_bot_per_tenant
  ON channel_connections(tenant_id,telegram_bot_id);
CREATE UNIQUE INDEX connected_telegram_bot_owner
  ON channel_connections(telegram_bot_id)
  WHERE telegram_bot_id IS NOT NULL AND status='connected';
CREATE INDEX idx_bundle_component ON sku_bundle_components(tenant_id, component_sku_id);
CREATE INDEX idx_inventory_import_batches_status
  ON inventory_import_batches(tenant_id, status, created_at);
CREATE INDEX idx_inventory_import_batch_rows_batch
  ON inventory_import_batch_rows(tenant_id, batch_id, row_number);
CREATE INDEX idx_tiktokshop_sku_stocks_tenant_shop_synced
  ON tiktokshop_sku_stocks(tenant_id,shop_id,synced_at);
CREATE INDEX reservation_allocation_reservation ON reservation_allocations(tenant_id,reservation_id);
CREATE INDEX reservations_expiry ON reservations(tenant_id,status,expires_at);
CREATE UNIQUE INDEX stock_lot_movement_ledger_uidx
  ON stock_lot_movements(tenant_id, ledger_id, lot_id, kind)
  WHERE ledger_id IS NOT NULL;
CREATE INDEX stock_lots_sku_warehouse_warranty
  ON stock_lots(tenant_id, sku_id, warehouse_id, warranty_ends_at);
CREATE INDEX stock_lots_warranty_remaining
  ON stock_lots(tenant_id, warranty_ends_at)
  WHERE quantity_remaining > 0;
CREATE INDEX stock_lots_balance_fefo
  ON stock_lots(tenant_id, warehouse_id, location_id, sku_id, warranty_ends_at, received_at, id)
  WHERE quantity_remaining > 0;
CREATE INDEX stock_lot_movements_source
  ON stock_lot_movements(tenant_id, source_movement_id);
CREATE INDEX warranties_line_status ON warranties(tenant_id,sales_order_line_id,status);
CREATE INDEX serial_issues_sales_line ON serial_issues(tenant_id,sales_order_line_id,sequence);
CREATE INDEX idx_user_notifications_feed ON user_notifications(tenant_id,user_id,is_hidden,created_at DESC);
CREATE UNIQUE INDEX idx_user_notifications_entity ON user_notifications(tenant_id,user_id,category,entity_type,entity_id) WHERE resolved_at IS NULL;
