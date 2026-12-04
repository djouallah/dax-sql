-- Dates 2025-11-15 to 2026-02-14 by quarter name, and the total: revenue, year to date (January 1 of the
-- last date's year to that date), store revenue and catalog quantity over the same dates a year before.
WITH ctx AS (
  SELECT d_quarter_name, d_date, false AS gt FROM date_dim WHERE d_date >= DATE '2025-11-15' AND d_date < DATE '2026-02-15'
  UNION ALL
  SELECT NULL, d_date, true FROM date_dim WHERE d_date >= DATE '2025-11-15' AND d_date < DATE '2026-02-15'),
g AS (SELECT DISTINCT d_quarter_name, gt FROM ctx),
last AS (SELECT d_quarter_name, gt, max(d_date) AS last_d FROM ctx GROUP BY ALL),
ly AS (SELECT DISTINCT c.d_quarter_name, c.gt, dd.d_date FROM ctx c JOIN date_dim dd ON dd.d_date = c.d_date - INTERVAL 1 YEAR),
ss AS (SELECT d_date, ss_ext_sales_price AS rev FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
cs AS (SELECT d_date, cs_quantity AS q FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1),
core AS (
  SELECT g.d_quarter_name, g.gt,
    (SELECT sum(rev) FROM ss JOIN ctx c ON c.d_date = ss.d_date WHERE c.gt = g.gt AND c.d_quarter_name IS NOT DISTINCT FROM g.d_quarter_name) AS rev,
    (SELECT sum(rev) FROM ss, last l WHERE l.gt = g.gt AND l.d_quarter_name IS NOT DISTINCT FROM g.d_quarter_name
       AND ss.d_date >= make_date(year(l.last_d), 1, 1) AND ss.d_date <= l.last_d) AS ytd,
    (SELECT sum(rev) FROM ss JOIN ly ON ly.d_date = ss.d_date WHERE ly.gt = g.gt AND ly.d_quarter_name IS NOT DISTINCT FROM g.d_quarter_name) AS sly,
    (SELECT sum(q) FROM cs JOIN ly ON ly.d_date = cs.d_date WHERE ly.gt = g.gt AND ly.d_quarter_name IS NOT DISTINCT FROM g.d_quarter_name) AS cly
  FROM g)
SELECT d_quarter_name, gt, rev, ytd, sly, cly FROM core
WHERE rev IS NOT NULL OR ytd IS NOT NULL OR sly IS NOT NULL OR cly IS NOT NULL
ORDER BY gt DESC, lower(d_quarter_name) NULLS FIRST
