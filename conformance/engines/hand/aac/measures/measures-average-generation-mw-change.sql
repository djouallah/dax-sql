-- [Average generation MW change] per region for 2026-08-04..07 against the four days before:
-- DIVIDE([Generation MWh], [Hours]) of each period; [Generation MWh] from fct_summary_daily up to
-- its newest day, then the 5-minute MW / 12; [Hours] 24 a whole regional day, then 5-minute
-- intervals / 12. A region filters its units (dim_duid) and fct_region(_daily).
WITH lw AS (SELECT max(date) AS d FROM fct_summary_daily),
lr AS (SELECT max(date) AS d FROM fct_region_daily),
per(p, a, b) AS (VALUES ('now', DATE '2026-08-04', DATE '2026-08-07'), ('before', DATE '2026-07-31', DATE '2026-08-03')),
gd AS (SELECT per.p, u.Region, sum(s.output_mwh) AS v FROM fct_summary_daily s JOIN dim_duid u ON u.DUID = s.DUID
       JOIN per ON s.date BETWEEN per.a AND per.b GROUP BY per.p, u.Region),
gf AS (SELECT per.p, u.Region, CAST(sum(greatest(f.mw, 0)) AS DOUBLE) / 12 AS v FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
       JOIN per ON f.date BETWEEN per.a AND per.b, lw WHERE f.date > lw.d GROUP BY per.p, u.Region),
hd AS (SELECT per.p, r.REGIONID AS Region, 24 * count(DISTINCT r.date) AS v FROM fct_region_daily r
       JOIN per ON r.date BETWEEN per.a AND per.b GROUP BY per.p, r.REGIONID),
hf AS (SELECT per.p, r.REGIONID AS Region, count(DISTINCT (r.date, r.time)) / 12 AS v FROM fct_region r
       JOIN per ON r.date BETWEEN per.a AND per.b, lr WHERE r.date > lr.d GROUP BY per.p, r.REGIONID),
m AS (SELECT per.p, per.a, per.b, g.Region,
        CASE WHEN gd.v IS NULL AND gf.v IS NULL THEN NULL ELSE coalesce(gd.v, 0) + coalesce(gf.v, 0) END AS gen,
        CASE WHEN hd.v IS NULL AND hf.v IS NULL THEN NULL ELSE coalesce(hd.v, 0) + coalesce(hf.v, 0) END AS hrs
      FROM per CROSS JOIN dim_region g
      LEFT JOIN gd ON gd.p = per.p AND gd.Region = g.Region LEFT JOIN gf ON gf.p = per.p AND gf.Region = g.Region
      LEFT JOIN hd ON hd.p = per.p AND hd.Region = g.Region LEFT JOIN hf ON hf.p = per.p AND hf.Region = g.Region),
v AS (SELECT *, gen / nullif(hrs, 0) AS avg_mw, 24 * (date_diff('day', a, b) + 1) AS whole FROM m)
SELECT n.Region,
  CASE WHEN n.hrs = n.whole AND b.hrs = b.whole AND nullif(b.avg_mw, 0) IS NOT NULL
       THEN 100 * (coalesce(n.avg_mw, 0) - b.avg_mw) / b.avg_mw END AS v
FROM v n JOIN v b ON b.Region = n.Region AND n.p = 'now' AND b.p = 'before'
WHERE n.hrs = n.whole AND b.hrs = b.whole AND nullif(b.avg_mw, 0) IS NOT NULL
