-- every date: store and catalog revenue (SAMPLE above the row count keeps all rows)
WITH s AS (
  SELECT ss_sold_date_sk AS k, SUM(ss_ext_sales_price) AS rev FROM store_sales GROUP BY ALL
), c AS (
  SELECT cs_sold_date_sk AS k, SUM(cs_ext_sales_price) AS rev FROM catalog_sales GROUP BY ALL
), t AS (
  SELECT d.d_date, SUM(s.rev) AS srev, SUM(c.rev) AS crev
  FROM date_dim d LEFT JOIN s ON s.k = d.d_date_sk_1 LEFT JOIN c ON c.k = d.d_date_sk_1
  GROUP BY d.d_date
)
SELECT * FROM t WHERE srev IS NOT NULL OR crev IS NOT NULL ORDER BY d_date
