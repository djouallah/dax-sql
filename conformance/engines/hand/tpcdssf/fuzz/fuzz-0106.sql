-- the store does not filter catalog_sales: the education's quantity a year back (with no date filter,
-- every year but the last) for every store name (no ghost store: catalog sales do not reach it).
-- Catalog sales with no (or an unknown) bill demographics make the ghost status group, its quantity
-- theirs; there m1's COALESCE reads a fact aggregate, so it is blank. Elsewhere m1 is 0 for none.
WITH c AS (
  SELECT cd.cd_education_status AS e, cd.cd_demo_sk IS NULL AS g, SUM(cs.cs_quantity) AS v
  FROM catalog_sales cs
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
  JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk AND d.d_year < (SELECT MAX(d_year) FROM date_dim)
  GROUP BY 1, 2
), e AS (
  SELECT DISTINCT cd_education_status AS e, false AS g FROM customer_demographics
  UNION ALL SELECT NULL, true WHERE EXISTS (SELECT 1 FROM c WHERE g AND v IS NOT NULL)
), n AS (
  SELECT DISTINCT s_store_name FROM store
)
SELECT n.s_store_name, e.e, c.v, CASE WHEN e.g THEN NULL ELSE ROUND(COALESCE(c.v, 0), 2) END
FROM n CROSS JOIN e
LEFT JOIN c ON c.e IS NOT DISTINCT FROM e.e AND c.g = e.g
