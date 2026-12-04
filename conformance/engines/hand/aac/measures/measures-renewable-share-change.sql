-- [Renewable share change] per region, window 4-7 Aug (4 days) against 31 Jul - 3 Aug, when both
-- periods have 24 * 4 [Hours] in the region
WITH lastg AS (SELECT max(date) AS d FROM fct_summary_daily),
lastr AS (SELECT max(date) AS d FROM fct_region_daily),
p AS (SELECT 'now' AS k, DATE '2026-08-04' AS a, DATE '2026-08-07' AS b
      UNION ALL SELECT 'before', DATE '2026-08-04' - INTERVAL 4 DAY, DATE '2026-08-04' - INTERVAL 1 DAY),
gu AS (SELECT date, DUID, output_mwh AS v FROM fct_summary_daily
       UNION ALL
       SELECT date, DUID, greatest(coalesce(mw, 0), 0)::DOUBLE / 12 FROM fct_summary WHERE date > (SELECT d FROM lastg)),
rs AS (SELECT p.k, d.Region,
         100 * coalesce(sum(gu.v) FILTER (WHERE d.Renewable = true), 0)
           / nullif(sum(gu.v) FILTER (WHERE d.Storage = false), 0) AS v
       FROM p JOIN gu ON gu.date BETWEEN p.a AND p.b JOIN dim_duid d ON d.DUID = gu.DUID GROUP BY ALL),
hd AS (SELECT REGIONID, date, 24 AS v FROM (SELECT DISTINCT REGIONID, date FROM fct_region_daily)
       UNION ALL
       SELECT REGIONID, date, count(DISTINCT time)::DOUBLE / 12 FROM fct_region WHERE date > (SELECT d FROM lastr) GROUP BY ALL),
h AS (SELECT p.k, hd.REGIONID, sum(hd.v) AS v FROM p JOIN hd ON hd.date BETWEEN p.a AND p.b GROUP BY ALL),
c AS (SELECT r.Region,
        CASE WHEN n.v IS NULL AND b.v IS NULL THEN NULL ELSE coalesce(n.v, 0) - coalesce(b.v, 0) END AS chg
      FROM dim_region r
      JOIN h hn ON hn.REGIONID = r.Region AND hn.k = 'now' AND hn.v = 96
      JOIN h hb ON hb.REGIONID = r.Region AND hb.k = 'before' AND hb.v = 96
      LEFT JOIN rs n ON n.Region = r.Region AND n.k = 'now'
      LEFT JOIN rs b ON b.Region = r.Region AND b.k = 'before')
SELECT Region, chg FROM c WHERE chg IS NOT NULL
