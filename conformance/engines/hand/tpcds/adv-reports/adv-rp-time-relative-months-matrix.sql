-- dates 2026-05-01 to 2026-10-31, year > month with subtotals: revenue, YTD to the cell's last date, YoY over the
-- cell's dates a year back
WITH r AS (
  SELECT d.d_date AS dt, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk GROUP BY ALL
), sel AS (SELECT d_date AS dt, d_year, d_moy FROM date_dim WHERE d_date >= DATE '2026-05-01' AND d_date < DATE '2026-11-01'),
cells AS (
  SELECT CASE WHEN GROUPING(d_year) = 0 THEN d_year END AS d_year, CASE WHEN GROUPING(d_moy) = 0 THEN d_moy END AS d_moy,
    GROUPING(d_year) = 1 AS gt, GROUPING(d_moy) = 1 AS mt, list(dt) AS dts, MAX(dt) AS last_dt
  FROM sel GROUP BY ROLLUP (d_year, d_moy)
), t AS (
  SELECT c.*,
    (SELECT SUM(rev) FROM r WHERE list_contains(c.dts, r.dt)) AS rev,
    (SELECT SUM(rev) FROM r WHERE r.dt BETWEEN date_trunc('year', c.last_dt)::DATE AND c.last_dt) AS ytd,
    (SELECT SUM(rev) FROM r WHERE r.dt IN (
       SELECT (x - INTERVAL 1 YEAR)::DATE FROM unnest(c.dts) u(x)
       UNION SELECT last_day((x - INTERVAL 1 YEAR)::DATE) FROM unnest(c.dts) u(x) WHERE x = last_day(x))) AS lrev
  FROM cells c
)
SELECT d_year, d_moy, gt, mt, rev, ytd, (COALESCE(rev, 0) - lrev) / NULLIF(lrev, 0) AS yoy FROM t
WHERE rev IS NOT NULL OR ytd IS NOT NULL OR lrev IS NOT NULL
ORDER BY gt DESC, d_year, mt DESC, d_moy
