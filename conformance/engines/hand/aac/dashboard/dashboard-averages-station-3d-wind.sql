-- By plant, wind units, dates 2026-08-09 to 2026-08-11 on fct_summary and fct_region (5-minute filters: 5-minute
-- rows only): average MW = generation MWh / hours (5-minute intervals of fct_region / 12 of the plant's regions:
-- dim_duid filters dim_region both ways), share = generation over the generation of every plant selected.
-- Plants with no generation have neither and are dropped.
WITH dd AS (SELECT * FROM dim_duid WHERE FuelSourceDescriptor = 'Wind'),
g AS (
  SELECT dd.Plant, sum(greatest(CAST(s.mw AS DOUBLE), 0)) / 12 AS gen
  FROM dd JOIN fct_summary s ON s.DUID = dd.DUID
  WHERE s.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11'
  GROUP BY dd.Plant),
h AS (
  SELECT dd.Plant, nullif(count(DISTINCT (fr.date, fr.time)), 0) / 12 AS hours
  FROM dd JOIN fct_region fr ON fr.REGIONID = dd.Region
  WHERE fr.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11'
  GROUP BY dd.Plant),
t AS (SELECT sum(gen) AS tot FROM g)
SELECT g.Plant AS series, g.gen / nullif(h.hours, 0) AS avg, 100 * g.gen / nullif(t.tot, 0) AS share
FROM g LEFT JOIN h ON h.Plant = g.Plant, t
ORDER BY avg DESC NULLS LAST, series NULLS FIRST
