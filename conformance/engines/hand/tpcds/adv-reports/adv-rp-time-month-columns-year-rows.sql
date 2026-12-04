-- year rows x month columns (with a column total): store and catalog revenue; the column header, then the body
WITH s AS (
  SELECT d.d_year, d.d_moy, SUM(ss.ss_ext_sales_price) AS rev FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk GROUP BY ALL
), c AS (
  SELECT d.d_year, d.d_moy, SUM(cs.cs_ext_sales_price) AS rev FROM catalog_sales cs JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk GROUP BY ALL
), g AS (
  SELECT d.d_year, d.d_moy, s.rev AS srev, c.rev AS crev
  FROM (SELECT DISTINCT d_year, d_moy FROM date_dim) d
  LEFT JOIN s ON s.d_year = d.d_year AND s.d_moy = d.d_moy LEFT JOIN c ON c.d_year = d.d_year AND c.d_moy = d.d_moy
), core AS (
  SELECT * FROM (
    SELECT d_year, CASE WHEN GROUPING(d_moy) = 0 THEN d_moy END AS d_moy, GROUPING(d_moy) = 1 AS ct, SUM(srev) AS srev, SUM(crev) AS crev
    FROM g GROUP BY d_year, ROLLUP (d_moy)
  ) WHERE srev IS NOT NULL OR crev IS NOT NULL
)
SELECT DISTINCT d_moy, ct FROM core ORDER BY ct, d_moy;
WITH s AS (
  SELECT d.d_year, d.d_moy, SUM(ss.ss_ext_sales_price) AS rev FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk GROUP BY ALL
), c AS (
  SELECT d.d_year, d.d_moy, SUM(cs.cs_ext_sales_price) AS rev FROM catalog_sales cs JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk GROUP BY ALL
), g AS (
  SELECT d.d_year, d.d_moy, s.rev AS srev, c.rev AS crev
  FROM (SELECT DISTINCT d_year, d_moy FROM date_dim) d
  LEFT JOIN s ON s.d_year = d.d_year AND s.d_moy = d.d_moy LEFT JOIN c ON c.d_year = d.d_year AND c.d_moy = d.d_moy
), core AS (
  SELECT * FROM (
    SELECT d_year, CASE WHEN GROUPING(d_moy) = 0 THEN d_moy END AS d_moy, GROUPING(d_moy) = 1 AS ct, SUM(srev) AS srev, SUM(crev) AS crev
    FROM g GROUP BY d_year, ROLLUP (d_moy)
  ) WHERE srev IS NOT NULL OR crev IS NOT NULL
), sec AS (
  SELECT d_moy, ct, row_number() OVER (ORDER BY ct, d_moy) - 1 AS idx FROM (SELECT DISTINCT d_moy, ct FROM core)
)
SELECT c.d_year, c.srev, c.crev, s.idx
FROM core c JOIN sec s ON s.d_moy IS NOT DISTINCT FROM c.d_moy AND s.ct = c.ct
ORDER BY c.d_year, s.idx
