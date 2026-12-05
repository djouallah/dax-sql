-- m1 ignores the demographics (the store table is not filtered by them): Fairview's store names.
-- customer_demographics has no blank row: sales with no demographics are its ghost member (gm), a group when
-- its catalog / store aggregates have rows; there m1, of a table that does not reach the demographics, is blank.
WITH m0 AS (
  SELECT cd.cd_marital_status AS k, cd.cd_demo_sk IS NULL AS gm, MIN(cs.cs_ext_sales_price) AS v
  FROM catalog_sales cs
  JOIN ship_mode sm ON sm.sm_ship_mode_sk = cs.cs_ship_mode_sk AND sm.sm_type = 'REGULAR'
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
  GROUP BY 1, 2
), m2 AS (
  SELECT cd.cd_marital_status AS k, cd.cd_demo_sk IS NULL AS gm, SUM(ss.ss_ext_sales_price) AS v
  FROM store_sales ss LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = ss.ss_cdemo_sk
  GROUP BY 1, 2
), m1 AS (
  SELECT NULLIF(COUNT(DISTINCT s_store_name) + MAX(CASE WHEN s_store_name IS NULL THEN 1 ELSE 0 END), 0) AS v
  FROM store WHERE s_city = 'Fairview'
), g AS (
  SELECT DISTINCT cd_marital_status AS k, false AS gm FROM customer_demographics
  UNION ALL SELECT NULL, true
)
SELECT g.k, m0.v, CASE WHEN NOT g.gm THEN m1.v END, m2.v
FROM g CROSS JOIN m1
LEFT JOIN m0 ON m0.k IS NOT DISTINCT FROM g.k AND m0.gm = g.gm
LEFT JOIN m2 ON m2.k IS NOT DISTINCT FROM g.k AND m2.gm = g.gm
WHERE m0.v IS NOT NULL OR (m1.v IS NOT NULL AND NOT g.gm) OR m2.v IS NOT NULL
