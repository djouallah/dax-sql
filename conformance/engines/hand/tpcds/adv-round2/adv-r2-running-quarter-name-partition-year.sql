-- Per (year, quarter name) of date_dim: catalog revenue, and its running total over the year's
-- quarter names in order; a row unless both are blank.
-- Sales whose date key finds no date are the ghost (blank year and quarter name): its revenue, and a
-- blank running total (the window's ALLSELECTED of date_dim has no ghost row).
WITH q AS (SELECT DISTINCT d_year, d_quarter_name FROM date_dim),
rv AS (SELECT d_year, d_quarter_name, sum(cs_ext_sales_price) AS rev FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1 GROUP BY ALL),
r AS (
  SELECT q.d_year, q.d_quarter_name, rv.rev,
    sum(rv.rev) OVER (PARTITION BY q.d_year ORDER BY q.d_quarter_name ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cum
  FROM q LEFT JOIN rv USING (d_year, d_quarter_name)
  UNION ALL
  SELECT NULL, NULL, sum(cs_ext_sales_price), NULL
  FROM catalog_sales LEFT JOIN date_dim ON cs_sold_date_sk = d_date_sk_1 WHERE d_date_sk_1 IS NULL
  HAVING count(*) > 0)
SELECT d_year, d_quarter_name, rev, cum FROM r
WHERE rev IS NOT NULL OR cum IS NOT NULL
ORDER BY d_year NULLS FIRST, d_quarter_name NULLS FIRST
