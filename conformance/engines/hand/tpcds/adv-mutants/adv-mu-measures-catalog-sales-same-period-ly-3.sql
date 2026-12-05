-- 2025Q1 and 2026Q1: the dates labelled so (TPC-DS labels some quarters' next day with them). Last year's: each
-- contiguous run of them a year back, its end the month's last day when the run ends on one (February 29)
WITH d AS (SELECT d_date FROM date_dim WHERE d_quarter_name IN ('2025Q1', '2026Q1')),
runs AS (SELECT MIN(d_date) AS lo, MAX(d_date) AS hi FROM (SELECT d_date, d_date - CAST(row_number() OVER (ORDER BY d_date) AS INTEGER) AS k FROM d) GROUP BY k),
ly AS (SELECT CAST(lo - INTERVAL 1 YEAR AS DATE) AS lo,
         CASE WHEN hi = last_day(hi) THEN last_day(CAST(hi - INTERVAL 1 YEAR AS DATE)) ELSE CAST(hi - INTERVAL 1 YEAR AS DATE) END AS hi FROM runs),
c AS (
  SELECT i.i_category,
         SUM(cs.cs_quantity) FILTER (WHERE EXISTS (SELECT 1 FROM ly WHERE dd.d_date BETWEEN ly.lo AND ly.hi)) AS ly,
         SUM(cs.cs_quantity) FILTER (WHERE dd.d_quarter_name IN ('2025Q1', '2026Q1')) AS q
  FROM catalog_sales cs JOIN date_dim dd ON dd.d_date_sk_1 = cs.cs_sold_date_sk LEFT JOIN item i ON i.i_item_sk = cs.cs_item_sk
  GROUP BY ALL
)
SELECT i_category, ly, q FROM c WHERE ly IS NOT NULL OR q IS NOT NULL ORDER BY i_category NULLS FIRST
