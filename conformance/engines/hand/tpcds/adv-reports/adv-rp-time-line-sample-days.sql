-- every date: store and catalog revenue (SAMPLE above the row count keeps all rows)
-- Sales whose date key finds no date are the ghost date (blank d_date).
WITH s AS (
  SELECT d.d_date, SUM(ss_ext_sales_price) AS rev FROM store_sales LEFT JOIN date_dim d ON ss_sold_date_sk = d.d_date_sk_1 GROUP BY ALL
), c AS (
  SELECT d.d_date, SUM(cs_ext_sales_price) AS rev FROM catalog_sales LEFT JOIN date_dim d ON cs_sold_date_sk = d.d_date_sk_1 GROUP BY ALL
)
SELECT coalesce(s.d_date, c.d_date) AS d_date, s.rev AS srev, c.rev AS crev
FROM s FULL JOIN c ON s.d_date IS NOT DISTINCT FROM c.d_date
WHERE s.rev IS NOT NULL OR c.rev IS NOT NULL
ORDER BY 1 NULLS FIRST
