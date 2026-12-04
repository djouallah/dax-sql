-- Per (year, quarter name) of date_dim: catalog revenue, and its running total over the year's
-- quarter names in order; a row unless both are blank.
WITH q AS (SELECT DISTINCT d_year, d_quarter_name FROM date_dim),
rv AS (SELECT d_year, d_quarter_name, sum(cs_ext_sales_price) AS rev FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1 GROUP BY ALL),
r AS (
  SELECT q.d_year, q.d_quarter_name, rv.rev,
    sum(rv.rev) OVER (PARTITION BY q.d_year ORDER BY q.d_quarter_name ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cum
  FROM q LEFT JOIN rv USING (d_year, d_quarter_name))
SELECT d_year, d_quarter_name, rev, cum FROM r
WHERE rev IS NOT NULL OR cum IS NOT NULL
ORDER BY d_year, d_quarter_name
