-- sales whose (bill or ship) demographics key finds no row are the ghost member: the blank education status
WITH b AS (SELECT cd.cd_education_status AS e, SUM(cs.cs_quantity) AS q FROM catalog_sales cs LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk GROUP BY ALL),
     s AS (SELECT cd.cd_education_status AS e, SUM(cs.cs_quantity) AS q FROM catalog_sales cs LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_ship_cdemo_sk GROUP BY ALL)
SELECT COALESCE(b.e, s.e) AS e, b.q, s.q
FROM b FULL JOIN s ON s.e IS NOT DISTINCT FROM b.e
ORDER BY e NULLS FIRST
