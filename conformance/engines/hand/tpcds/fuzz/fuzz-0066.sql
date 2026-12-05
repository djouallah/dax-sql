-- the store measures do not depend on the ship mode; the store table is not filtered by the
-- groups, so DISTINCTCOUNT(s_city) is the number of cities. customer_demographics and ship_mode have no
-- blank row: a sale with no demographics (store or catalog) or no ship mode (catalog) is a ghost member,
-- its groups shown where its aggregates have rows. item's blank row (the promotion relationship does not
-- rely on integrity) has no sales: no group. In a ghost ship mode group the store measures, of a table
-- that does not reach ship_mode, are blank.
WITH st AS (
  SELECT cd.cd_marital_status AS m, cd.cd_demo_sk IS NULL AS gm, i.i_class AS c,
    COUNT(DISTINCT ss.ss_customer_sk) + MAX(CASE WHEN ss.ss_customer_sk IS NULL THEN 1 ELSE 0 END) AS dc,
    ROUND(AVG(ss.ss_ext_sales_price), 4) AS avg_price,
    SUM(ss.ss_net_profit) AS profit, MIN(ss.ss_ext_sales_price) AS min_price
  FROM store_sales ss
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = ss.ss_cdemo_sk
  JOIN item i ON i.i_item_sk = ss.ss_item_sk
  GROUP BY 1, 2, 3
), cities AS (
  SELECT COUNT(DISTINCT s_city) + MAX(CASE WHEN s_city IS NULL THEN 1 ELSE 0 END) AS n FROM store
), m0 AS (
  SELECT m, gm, c, dc / NULLIF(avg_price, 0) AS q, CASE WHEN cities.n > 1 THEN profit ELSE min_price END AS r
  FROM st CROSS JOIN cities
), cat AS (
  SELECT cd.cd_marital_status AS m, cd.cd_demo_sk IS NULL AS gm, i.i_class AS c,
    sm.sm_type AS s, sm.sm_ship_mode_sk IS NULL AS gs, MIN(cs.cs_net_profit) AS v
  FROM catalog_sales cs
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
  JOIN item i ON i.i_item_sk = cs.cs_item_sk
  LEFT JOIN ship_mode sm ON sm.sm_ship_mode_sk = cs.cs_ship_mode_sk
  GROUP BY 1, 2, 3, 4, 5
), mg AS (
  SELECT DISTINCT cd_marital_status AS m, false AS gm FROM customer_demographics
  UNION ALL SELECT NULL, true WHERE EXISTS (SELECT 1 FROM m0 WHERE gm) OR EXISTS (SELECT 1 FROM cat WHERE gm)
), sg AS (
  SELECT DISTINCT sm_type AS s, false AS gs FROM ship_mode
  UNION ALL SELECT NULL, true WHERE EXISTS (SELECT 1 FROM cat WHERE gs)
), g AS (
  SELECT * FROM mg CROSS JOIN (SELECT DISTINCT i_class AS c FROM item) CROSS JOIN sg
), r AS (
  SELECT g.m, g.c, g.s,
    CASE WHEN g.gs OR (m0.q IS NULL AND m0.r IS NULL) THEN NULL ELSE COALESCE(m0.q, 0) - COALESCE(m0.r, 0) END AS v0,
    cat.v AS v1
  FROM g
  LEFT JOIN m0 ON m0.m IS NOT DISTINCT FROM g.m AND m0.gm = g.gm AND m0.c IS NOT DISTINCT FROM g.c
  LEFT JOIN cat ON cat.m IS NOT DISTINCT FROM g.m AND cat.gm = g.gm AND cat.c IS NOT DISTINCT FROM g.c AND cat.s IS NOT DISTINCT FROM g.s AND cat.gs = g.gs
)
SELECT m, c, s, v0, v1, v1 FROM r WHERE v0 IS NOT NULL OR v1 IS NOT NULL
