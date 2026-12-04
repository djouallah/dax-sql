-- Capacity factor by fuel and unit (with a subtotal per fuel), units with capacity, not storage, calendar dates
-- 2026-07-28 to 2026-08-11 (no 5-minute filter): generation from fct_summary_daily (5-minute rows after the
-- newest whole day added) over capacity (MW of the units with output) times hours (24 a day in
-- fct_region_daily, plus 5-minute intervals after its newest day, of the regions the units reach: dim_duid
-- filters dim_region both ways). Rows with a capacity factor only.
WITH dd AS (SELECT * FROM dim_duid WHERE RegCapMW > 0 AND NOT coalesce(Storage, false) AND FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1')),
grp AS (
  SELECT FuelSourceDescriptor AS fuel, DUID AS gduid, StationName AS station, false AS total, DUID AS m FROM dd
  UNION ALL
  SELECT FuelSourceDescriptor, NULL, NULL, true, DUID FROM dd),
lastd AS (SELECT max(date) AS d FROM fct_summary_daily),
lastr AS (SELECT max(date) AS d FROM fct_region_daily),
out AS (
  SELECT x.DUID, CAST(x.output_mwh AS DOUBLE) AS mwh FROM fct_summary_daily x
  WHERE x.date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'
  UNION ALL
  SELECT s.DUID, greatest(CAST(s.mw AS DOUBLE), 0) / 12 FROM fct_summary s, lastd
  WHERE s.date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11' AND s.date > lastd.d),
um AS (SELECT DUID, sum(mwh) AS gen FROM out GROUP BY DUID),
g AS (
  SELECT grp.fuel, grp.gduid, grp.station, grp.total, sum(um.gen) AS gen,
         sum(dd.RegCapMW) FILTER (WHERE um.DUID IS NOT NULL) AS cap
  FROM grp JOIN dd ON dd.DUID = grp.m LEFT JOIN um ON um.DUID = grp.m
  GROUP BY ALL),
h AS (
  SELECT grp.fuel, grp.gduid, grp.total,
         CASE WHEN count(DISTINCT rd.date) = 0 AND count(DISTINCT (fr.date, fr.time)) FILTER (WHERE fr.date IS NOT NULL) = 0 THEN NULL
              ELSE 24 * count(DISTINCT rd.date) + count(DISTINCT (fr.date, fr.time)) FILTER (WHERE fr.date IS NOT NULL) / 12 END AS hours
  FROM grp JOIN dd ON dd.DUID = grp.m
  LEFT JOIN fct_region_daily rd ON rd.REGIONID = dd.Region AND rd.date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'
  LEFT JOIN (SELECT fr.* FROM fct_region fr, lastr WHERE fr.date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11' AND fr.date > lastr.d) fr
         ON fr.REGIONID = dd.Region
  GROUP BY ALL),
r AS (
  SELECT g.fuel, g.gduid, g.station, g.cap, 100 * g.gen / nullif(g.cap * h.hours, 0) AS cf, g.total
  FROM g JOIN h ON h.fuel IS NOT DISTINCT FROM g.fuel AND h.gduid IS NOT DISTINCT FROM g.gduid AND h.total = g.total)
SELECT * FROM r WHERE cf IS NOT NULL
ORDER BY cf, fuel NULLS FIRST, gduid NULLS FIRST, station NULLS FIRST, total
