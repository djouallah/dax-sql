-- Per catalog page type: ship modes whose catalog quantity (within the type) beats the average over
-- the modes with a quantity; "count|revenue|profit" of those modes, blanks formatted as ''.
-- Sales whose page key finds no page are the ghost page (blank type, with the pages of blank type);
-- sales whose ship mode key finds no mode are the ghost mode (blank key): iterated by the average and
-- the filter over ALL(ship_mode[sm_ship_mode_sk]) like a mode, since the body is a quantity of those sales.
WITH f AS (
  SELECT cp.cp_type, sm.sm_ship_mode_sk AS m, cs_quantity, cs_ext_sales_price, cs_net_profit
  FROM catalog_sales LEFT JOIN catalog_page cp ON cs_catalog_page_sk = cp.cp_catalog_page_sk
  LEFT JOIN ship_mode sm ON cs_ship_mode_sk = sm.sm_ship_mode_sk),
t AS (SELECT DISTINCT cp_type FROM catalog_page UNION SELECT NULL),
modes AS (SELECT sm_ship_mode_sk AS m FROM ship_mode UNION ALL SELECT NULL),
mq AS (
  SELECT t.cp_type, modes.m,
    (SELECT sum(cs_quantity) FROM f WHERE f.cp_type IS NOT DISTINCT FROM t.cp_type AND f.m IS NOT DISTINCT FROM modes.m) AS qty
  FROM t, modes),
av AS (SELECT cp_type, avg(qty) AS a FROM mq GROUP BY cp_type),
busy AS (SELECT mq.cp_type, mq.m FROM mq JOIN av ON av.cp_type IS NOT DISTINCT FROM mq.cp_type
  WHERE mq.qty IS NOT NULL AND coalesce(mq.qty, 0) > coalesce(av.a, 0)),
r AS (
  SELECT t.cp_type,
    (SELECT nullif(count(*), 0) FROM busy WHERE busy.cp_type IS NOT DISTINCT FROM t.cp_type) AS n,
    (SELECT sum(cs_ext_sales_price) FROM f JOIN busy ON busy.cp_type IS NOT DISTINCT FROM f.cp_type AND busy.m IS NOT DISTINCT FROM f.m
      WHERE f.cp_type IS NOT DISTINCT FROM t.cp_type) AS rev,
    (SELECT sum(cs_net_profit) FROM f JOIN busy ON busy.cp_type IS NOT DISTINCT FROM f.cp_type AND busy.m IS NOT DISTINCT FROM f.m
      WHERE f.cp_type IS NOT DISTINCT FROM t.cp_type) AS np
  FROM t)
SELECT cp_type,
  coalesce(n::VARCHAR, '') || '|' || coalesce(round(rev, 2)::DECIMAL(18,2)::VARCHAR, '') || '|' || coalesce(round(np, 2)::DECIMAL(18,2)::VARCHAR, '')
FROM r
WHERE cp_type IS NOT NULL OR EXISTS (SELECT 1 FROM catalog_page WHERE catalog_page.cp_type IS NULL) OR EXISTS (SELECT 1 FROM f WHERE f.cp_type IS NULL)
ORDER BY cp_type NULLS FIRST
