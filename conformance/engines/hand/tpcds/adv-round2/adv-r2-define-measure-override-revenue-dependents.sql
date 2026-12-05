-- The query redefines Store Revenue as the list price sum; the model's measures built on it (same
-- period LY, YoY, YTD) keep the model's own Store Revenue (the sales price sum). Per year: the
-- redefined revenue, the previous year's model revenue, the model YoY and the model YTD.
-- Sales whose date key finds no date are the ghost year (blank): only its own revenue, the date
-- functions (same period LY, YTD) reach no date from it.
WITH years AS (SELECT DISTINCT d_year FROM date_dim),
rv AS (SELECT d_year, sum(ss_ext_list_price) AS lst, sum(ss_ext_sales_price) AS rev
  FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 GROUP BY d_year),
r AS (
  SELECT y.d_year, cur.lst, ly.rev AS ly,
    CASE WHEN coalesce(ly.rev, 0) = 0 THEN NULL ELSE (coalesce(cur.rev, 0) - ly.rev)::DOUBLE / ly.rev::DOUBLE END AS yoy,
    cur.rev AS ytd
  FROM years y LEFT JOIN rv cur ON cur.d_year = y.d_year
  LEFT JOIN rv ly ON ly.d_year = y.d_year - 1
  UNION ALL
  SELECT NULL, sum(ss_ext_list_price), NULL, NULL, NULL
  FROM store_sales LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 WHERE d_date_sk_1 IS NULL
  HAVING count(*) > 0)
SELECT d_year, lst, ly, yoy, ytd FROM r
WHERE coalesce(lst, ly, yoy, ytd) IS NOT NULL
ORDER BY d_year NULLS FIRST
