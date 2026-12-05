-- m0: no item filter to remove: the profit over itself; m2: RANKX of COUNTROWS, which no class row
-- changes (no CALCULATE): 1 for every group of real dimension rows, so every pair of them is a group.
-- A store sale with no demographics or no store is a ghost member (both dimensions have no blank row):
-- its groups show only where its quarter-4 sales are (the TREATAS fails on a sale with no date), and
-- their RANKX is blank.
WITH f AS (
  SELECT cd.cd_education_status AS e, st.s_city AS c, cd.cd_demo_sk IS NULL OR st.s_store_sk IS NULL AS ghost,
    SUM(ss.ss_net_profit) AS p, ABS(MAX(ss.ss_ext_sales_price)) AS mx
  FROM store_sales ss
  JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk AND d.d_qoy = 4
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = ss.ss_cdemo_sk
  LEFT JOIN store st ON st.s_store_sk = ss.ss_store_sk
  GROUP BY 1, 2, 3
), g AS (
  SELECT e, c, false AS ghost FROM (SELECT DISTINCT cd_education_status AS e FROM customer_demographics)
    CROSS JOIN (SELECT DISTINCT s_city AS c FROM store)
  UNION ALL
  SELECT e, c, true FROM f WHERE ghost
)
SELECT g.e, g.c, f.p / NULLIF(f.p, 0), f.mx, CASE WHEN NOT g.ghost THEN 1 END
FROM g LEFT JOIN f ON f.e IS NOT DISTINCT FROM g.e AND f.c IS NOT DISTINCT FROM g.c AND f.ghost = g.ghost
