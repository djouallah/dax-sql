-- [Average price change] per region for 2026-08-04..07 against the four days before, when both
-- periods have whole [Hours]. [Average price] weighs a whole day 288 intervals, then the 5-minute
-- prices; a decimal over an integer count, to four places.
WITH lr AS (SELECT max(date) AS d FROM fct_region_daily),
per(p, a, b) AS (VALUES ('now', DATE '2026-08-04', DATE '2026-08-07'), ('before', DATE '2026-07-31', DATE '2026-08-03')),
dd AS (SELECT per.p, r.REGIONID AS Region, 288 * sum(r.price) AS s, 288 * count(r.price) AS c, 24 * count(DISTINCT r.date) AS h
       FROM fct_region_daily r JOIN per ON r.date BETWEEN per.a AND per.b GROUP BY per.p, r.REGIONID),
ff AS (SELECT per.p, r.REGIONID AS Region, sum(r.price) AS s, count(r.price) AS c, count(DISTINCT (r.date, r.time)) / 12 AS h
       FROM fct_region r JOIN per ON r.date BETWEEN per.a AND per.b, lr WHERE r.date > lr.d GROUP BY per.p, r.REGIONID),
m AS (SELECT per.p, per.a, per.b, g.Region,
        CASE WHEN dd.s IS NULL AND ff.s IS NULL THEN NULL ELSE coalesce(dd.s, 0) + coalesce(ff.s, 0) END AS s,
        CASE WHEN dd.c IS NULL AND ff.c IS NULL THEN NULL ELSE coalesce(dd.c, 0) + coalesce(ff.c, 0) END AS c,
        CASE WHEN dd.h IS NULL AND ff.h IS NULL THEN NULL ELSE coalesce(dd.h, 0) + coalesce(ff.h, 0) END AS hrs
      FROM per CROSS JOIN dim_region g
      LEFT JOIN dd ON dd.p = per.p AND dd.Region = g.Region LEFT JOIN ff ON ff.p = per.p AND ff.Region = g.Region),
v AS (SELECT *, round(s / nullif(c, 0), 4) AS price, 24 * (date_diff('day', a, b) + 1) AS whole FROM m),
r AS (SELECT n.Region, CASE WHEN n.hrs = n.whole AND b.hrs = b.whole AND NOT (n.price IS NULL AND b.price IS NULL)
                THEN coalesce(n.price, 0) - coalesce(b.price, 0) END AS v
      FROM v n JOIN v b ON b.Region = n.Region AND n.p = 'now' AND b.p = 'before')
SELECT Region, v FROM r WHERE v IS NOT NULL
