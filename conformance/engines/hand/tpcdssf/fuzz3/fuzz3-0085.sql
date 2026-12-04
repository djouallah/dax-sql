-- per store city: store profit; the catalog quantity's change over a year (catalog sales know no store: all of it
-- against every date a year back); the store revenue once per ship mode type (ship modes filter no store sale).
-- The ghost store (store sales whose store finds no row) shows by its profit; there the catalog measure (no path to
-- store) is blank
WITH ly AS (
  SELECT (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM date_dim
  UNION SELECT last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM date_dim WHERE d_date = last_day(d_date)
), y AS (
  SELECT (COALESCE(SUM(cs.cs_quantity), 0) - SUM(cs.cs_quantity) FILTER (WHERE d.d_date IN (SELECT dt FROM ly)))
    / NULLIF(SUM(cs.cs_quantity) FILTER (WHERE d.d_date IN (SELECT dt FROM ly)), 0) AS yoy
  FROM catalog_sales cs LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
), s AS (
  SELECT st.s_city, st.s_store_sk IS NULL AS ghost, SUM(ss.ss_net_profit) AS np, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss LEFT JOIN store st ON st.s_store_sk = ss.ss_store_sk
  GROUP BY ALL
), g AS (
  SELECT DISTINCT s_city, false AS ghost FROM store
  UNION ALL SELECT NULL, true WHERE EXISTS (SELECT 1 FROM s WHERE ghost AND np IS NOT NULL)
)
SELECT g.s_city, s.np AS m0, CASE WHEN g.ghost THEN NULL ELSE y.yoy END AS m1,
  s.rev * (SELECT COUNT(DISTINCT sm_type) FROM ship_mode) AS m2
FROM g LEFT JOIN s ON s.s_city IS NOT DISTINCT FROM g.s_city AND s.ghost = g.ghost CROSS JOIN y
WHERE s.np IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
