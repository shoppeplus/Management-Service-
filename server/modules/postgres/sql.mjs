// Only translate repository SQL. User data always travels separately as bound parameters.
export function postgresQuery(source) {
  let index = 0
  return source
    .replace(/json_each\(\?\)/gi, 'jsonb_array_elements_text(?::jsonb)')
    .replace(
      /datetime\('now','([+-]\d+ (?:days|hours))'\)/gi,
      "(CURRENT_TIMESTAMP + interval '$1')",
    )
    .replace(/datetime\(([\w.]+)\)/gi, '$1::timestamptz')
    .replaceAll("date('now','+30 days')", '(CURRENT_DATE + 30)')
    .replaceAll("date('now')", 'CURRENT_DATE')
    .replaceAll('sku=? COLLATE NOCASE', 'lower(sku)=lower(?)')
    .replaceAll('account_name COLLATE NOCASE', 'lower(account_name)')
    .replaceAll('ON CONFLICT(id)', 'ON CONFLICT(tenant_id,id)')
    .replaceAll('ORDER BY createdAt', 'ORDER BY "createdAt"')
    .replaceAll('char(10)', 'chr(10)')
    .replace(/GLOB '([a-z]+)\.\*'/g, "LIKE '$1.%'")
    .replaceAll(
      'SELECT DISTINCT category FROM inventory_skus',
      'SELECT DISTINCT category,lower(category) AS category_sort FROM inventory_skus',
    )
    .replaceAll('GROUP BY a.id ORDER BY a.code', 'GROUP BY a.tenant_id,a.id ORDER BY a.code')
    .replaceAll('GROUP BY sku.id', 'GROUP BY sku.tenant_id,sku.id')
    .replaceAll(
      'MAX(balance.on_hand-balance.reserved,0)',
      'GREATEST(balance.on_hand-balance.reserved,0)',
    )
    .replaceAll('? IS NULL', '?::text IS NULL')
    .replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?|\bAS\s+([a-z]\w*[A-Z]\w*)\b/g, (match, alias) =>
      alias ? 'AS "' + alias + '"' : match === '?' ? '$' + ++index : match,
    )
}
