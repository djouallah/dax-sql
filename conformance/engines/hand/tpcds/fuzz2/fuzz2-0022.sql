-- per year and item color: archive source rows, which no filter reaches. A sale with no or an unknown
-- date or item adds the blank year or color (item always has its blank row)
-- item has its blank row (Direct Lake: the promotion relationship does not rely on integrity)
SELECT y.d_year, c.i_color, a.n
FROM (
  SELECT DISTINCT d_year FROM date_dim
  UNION SELECT NULL WHERE EXISTS (SELECT 1 FROM store_sales WHERE ss_sold_date_sk IS NULL OR ss_sold_date_sk NOT IN (SELECT d_date_sk_1 FROM date_dim))
    OR EXISTS (SELECT 1 FROM catalog_sales WHERE cs_sold_date_sk IS NULL OR cs_sold_date_sk NOT IN (SELECT d_date_sk_1 FROM date_dim))
) y
CROSS JOIN (
  SELECT DISTINCT i_color FROM item
  UNION SELECT NULL
) c
CROSS JOIN (SELECT SUM(row_count) AS n FROM stg_tpcds_archive_log) a
WHERE a.n IS NOT NULL
