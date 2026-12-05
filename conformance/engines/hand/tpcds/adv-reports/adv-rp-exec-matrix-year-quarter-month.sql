-- Year > quarter > month with subtotals: store revenue, YoY against the row's dates a year back, and the YTD
-- from January 1 of the row's last date's year to that date.
-- Fact rows whose date key finds no date row form the date ghost member: a blank year, quarter and month
-- at every level, with their revenue only (no dates a year back, no YTD); the grand total's revenue counts them.
WITH f AS (SELECT d_date, ss_ext_sales_price AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
rws AS (SELECT DISTINCT d_year AS y, d_qoy AS q, d_moy AS m, false AS t0, false AS t1, false AS t2 FROM date_dim
        UNION ALL SELECT DISTINCT d_year, d_qoy, NULL, false, false, true FROM date_dim
        UNION ALL SELECT DISTINCT d_year, NULL, NULL, false, true, true FROM date_dim
        UNION ALL SELECT NULL, NULL, NULL, true, true, true),
rd AS (SELECT r.*, d.d_date FROM rws r JOIN date_dim d ON r.t0 OR (d.d_year = r.y AND (r.t1 OR (d.d_qoy = r.q AND (r.t2 OR d.d_moy = r.m))))),
rly AS (SELECT y, q, m, t0, t1, t2, (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM rd
        UNION SELECT y, q, m, t0, t1, t2, last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM rd WHERE d_date = last_day(d_date)),
hi AS (SELECT y, q, m, t0, t1, t2, max(d_date) AS hi FROM rd GROUP BY ALL),
x AS (SELECT h.y, h.q, h.m, h.t0, h.t1, h.t2,
        (SELECT sum(f.v) FROM rd JOIN f USING (d_date) WHERE rd.y IS NOT DISTINCT FROM h.y AND rd.q IS NOT DISTINCT FROM h.q AND rd.m IS NOT DISTINCT FROM h.m AND rd.t0 = h.t0 AND rd.t1 = h.t1 AND rd.t2 = h.t2) AS rev,
        (SELECT sum(f.v) FROM rly JOIN f ON f.d_date = rly.dt WHERE rly.y IS NOT DISTINCT FROM h.y AND rly.q IS NOT DISTINCT FROM h.q AND rly.m IS NOT DISTINCT FROM h.m AND rly.t0 = h.t0 AND rly.t1 = h.t1 AND rly.t2 = h.t2) AS ly,
        (SELECT sum(f.v) FROM f WHERE f.d_date BETWEEN date_trunc('year', h.hi) AND h.hi) AS ytd
      FROM hi h),
g AS (SELECT sum(ss_ext_sales_price) AS v FROM store_sales LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 WHERE d_date_sk_1 IS NULL),
x2 AS (SELECT y, q, m, t0, t1, t2, CASE WHEN t0 THEN rev + coalesce((SELECT v FROM g), 0) ELSE rev END AS rev, ly, ytd FROM x
       UNION ALL SELECT NULL, NULL, NULL, false, l.t1, l.t2, g.v, NULL, NULL FROM g, (VALUES (true, true), (false, true), (false, false)) l(t1, t2)),
y AS (SELECT y, q, m, t0, t1, t2, rev, (coalesce(rev, 0) - coalesce(ly, 0)) / nullif(ly, 0) AS yoy, ytd FROM x2)
SELECT * FROM y WHERE coalesce(rev, yoy, ytd) IS NOT NULL
ORDER BY t0 DESC, y NULLS FIRST, t1 DESC, q NULLS FIRST, t2 DESC, m NULLS FIRST
