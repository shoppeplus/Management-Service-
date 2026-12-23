CREATE UNIQUE INDEX IF NOT EXISTS idx_facebook_pages_page_id_unique
  ON facebook_pages(page_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tiktokshop_accounts_shop_id_unique
  ON tiktokshop_accounts(shop_id);
