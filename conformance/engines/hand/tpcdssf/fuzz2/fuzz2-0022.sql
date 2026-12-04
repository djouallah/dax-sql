-- per year and item color: archive source rows, which no filter reaches. The ghost year (a sale with
-- no or an unknown date) is no group: archive rows do not reach date_dim
-- item has its blank row (Direct Lake: the promotion relationship does not rely on integrity)
SELECT y.d_year, c.i_color, a.n
FROM (
  SELECT DISTINCT d_year FROM date_dim
) y
CROSS JOIN (
  SELECT DISTINCT i_color FROM item
  UNION SELECT NULL -- item's blank row (the promotion relationship does not rely on integrity)
) c
CROSS JOIN (SELECT SUM(row_count) AS n FROM stg_tpcds_archive_log) a
WHERE a.n IS NOT NULL
