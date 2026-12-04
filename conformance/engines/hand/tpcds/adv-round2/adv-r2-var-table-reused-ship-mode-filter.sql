-- Per catalog page type: ship modes whose catalog quantity (within the type) beats the average over
-- the modes with a quantity; "count|revenue|profit" of those modes, blanks formatted as ''.
WITH t AS (SELECT DISTINCT cp_type FROM catalog_page),
mq AS (
  SELECT t.cp_type, sm.sm_ship_mode_sk,
    (SELECT sum(cs_quantity) FROM catalog_sales JOIN catalog_page ON cs_catalog_page_sk = cp_catalog_page_sk
      WHERE catalog_page.cp_type IS NOT DISTINCT FROM t.cp_type AND cs_ship_mode_sk = sm.sm_ship_mode_sk) AS qty
  FROM t, ship_mode sm),
av AS (SELECT cp_type, avg(qty) AS a FROM mq GROUP BY cp_type),
busy AS (SELECT mq.cp_type, mq.sm_ship_mode_sk FROM mq JOIN av USING (cp_type) WHERE coalesce(mq.qty, 0) > coalesce(av.a, 0)),
r AS (
  SELECT t.cp_type,
    (SELECT nullif(count(*), 0) FROM busy WHERE busy.cp_type IS NOT DISTINCT FROM t.cp_type) AS n,
    (SELECT sum(cs_ext_sales_price) FROM catalog_sales JOIN catalog_page ON cs_catalog_page_sk = cp_catalog_page_sk
      JOIN busy ON busy.cp_type IS NOT DISTINCT FROM catalog_page.cp_type AND busy.sm_ship_mode_sk = cs_ship_mode_sk
      WHERE catalog_page.cp_type IS NOT DISTINCT FROM t.cp_type) AS rev,
    (SELECT sum(cs_net_profit) FROM catalog_sales JOIN catalog_page ON cs_catalog_page_sk = cp_catalog_page_sk
      JOIN busy ON busy.cp_type IS NOT DISTINCT FROM catalog_page.cp_type AND busy.sm_ship_mode_sk = cs_ship_mode_sk
      WHERE catalog_page.cp_type IS NOT DISTINCT FROM t.cp_type) AS np
  FROM t)
SELECT cp_type,
  coalesce(n::VARCHAR, '') || '|' || coalesce(round(rev, 2)::DECIMAL(18,2)::VARCHAR, '') || '|' || coalesce(round(np, 2)::DECIMAL(18,2)::VARCHAR, '')
FROM r
ORDER BY cp_type
