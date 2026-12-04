-- Capacity factor by fuel and unit (with a subtotal per fuel), units with capacity, not storage, dates
-- 2026-08-09 to 2026-08-11 on fct_summary and fct_region (5-minute filters: 5-minute rows only): generation
-- over capacity (MW of the units with rows) times hours (5-minute intervals of fct_region / 12, of the regions
-- the units reach: dim_duid filters dim_region both ways). Rows with a capacity factor only.
WITH dd AS (SELECT * FROM dim_duid WHERE RegCapMW > 0 AND NOT coalesce(Storage, false) AND FuelSourceDescriptor = 'Solar'),
grp AS (
  SELECT FuelSourceDescriptor AS fuel, DUID AS gduid, StationName AS station, false AS total, DUID AS m FROM dd
  UNION ALL
  SELECT FuelSourceDescriptor, NULL, NULL, true, DUID FROM dd),
um AS (
  SELECT s.DUID, sum(greatest(CAST(s.mw AS DOUBLE), 0)) / 12 AS gen FROM fct_summary s
  WHERE s.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND s.DUID IN ('HPR1', 'BALDHWF1')
  GROUP BY s.DUID),
g AS (
  SELECT grp.fuel, grp.gduid, grp.station, grp.total, sum(um.gen) AS gen,
         sum(dd.RegCapMW) FILTER (WHERE um.DUID IS NOT NULL) AS cap
  FROM grp JOIN dd ON dd.DUID = grp.m LEFT JOIN um ON um.DUID = grp.m
  GROUP BY ALL),
h AS (
  SELECT grp.fuel, grp.gduid, grp.total, nullif(count(DISTINCT (fr.date, fr.time)) FILTER (WHERE fr.date IS NOT NULL), 0) / 12 AS hours
  FROM grp JOIN dd ON dd.DUID = grp.m
  LEFT JOIN fct_region fr ON fr.REGIONID = dd.Region AND fr.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11'
  GROUP BY ALL),
r AS (
  SELECT g.fuel, g.gduid, g.station, g.cap, 100 * g.gen / nullif(g.cap * h.hours, 0) AS cf, g.total
  FROM g JOIN h ON h.fuel IS NOT DISTINCT FROM g.fuel AND h.gduid IS NOT DISTINCT FROM g.gduid AND h.total = g.total)
SELECT * FROM r WHERE cf IS NOT NULL
ORDER BY cf, fuel NULLS FIRST, gduid NULLS FIRST, station NULLS FIRST, total
