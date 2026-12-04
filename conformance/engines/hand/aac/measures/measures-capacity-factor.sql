-- [Capacity factor] per fuel, 2026-08-07..13: DIVIDE(100 x [Generation MWh] of units with RegCapMW > 0,
-- [Capacity MW] x [Hours]). A fuel filters dim_duid, and through its both-ways relationship
-- dim_region, so [Hours] counts the days of fct_region_daily (and 5-minute intervals after its
-- newest day) of the regions that have a unit of that fuel.
WITH lw AS (SELECT max(date) AS d FROM fct_summary_daily),
lr AS (SELECT max(date) AS d FROM fct_region_daily),
fuels AS (SELECT DISTINCT FuelSourceDescriptor AS fuel FROM dim_duid),
ids AS (SELECT DUID FROM fct_summary_daily WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'
        UNION SELECT f.DUID FROM fct_summary f, lw WHERE f.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' AND f.date > lw.d),
cap AS (SELECT u.FuelSourceDescriptor AS fuel, sum(u.RegCapMW) AS cap FROM dim_duid u JOIN ids ON ids.DUID = u.DUID GROUP BY 1),
gd AS (SELECT u.FuelSourceDescriptor AS fuel, sum(s.output_mwh) AS v FROM fct_summary_daily s JOIN dim_duid u ON u.DUID = s.DUID
       WHERE s.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' AND u.RegCapMW > 0 GROUP BY 1),
gf AS (SELECT u.FuelSourceDescriptor AS fuel, CAST(sum(greatest(f.mw, 0)) AS DOUBLE) / 12 AS v FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID, lw
       WHERE f.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' AND f.date > lw.d AND u.RegCapMW > 0 GROUP BY 1),
fr AS (SELECT DISTINCT FuelSourceDescriptor AS fuel, Region FROM dim_duid),
hd AS (SELECT fr.fuel, 24 * count(DISTINCT r.date) AS v FROM fr JOIN fct_region_daily r ON r.REGIONID = fr.Region
       WHERE r.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' GROUP BY fr.fuel),
hf AS (SELECT fr.fuel, count(DISTINCT (r.date, r.time)) / 12 AS v FROM fr JOIN fct_region r ON r.REGIONID = fr.Region, lr
       WHERE r.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' AND r.date > lr.d GROUP BY fr.fuel),
m AS (SELECT k.fuel, cap.cap,
        CASE WHEN gd.v IS NULL AND gf.v IS NULL THEN NULL ELSE coalesce(gd.v, 0) + coalesce(gf.v, 0) END AS gen,
        CASE WHEN hd.v IS NULL AND hf.v IS NULL THEN NULL ELSE coalesce(hd.v, 0) + coalesce(hf.v, 0) END AS hrs
      FROM fuels k
      LEFT JOIN cap ON cap.fuel IS NOT DISTINCT FROM k.fuel LEFT JOIN gd ON gd.fuel IS NOT DISTINCT FROM k.fuel
      LEFT JOIN gf ON gf.fuel IS NOT DISTINCT FROM k.fuel LEFT JOIN hd ON hd.fuel IS NOT DISTINCT FROM k.fuel
      LEFT JOIN hf ON hf.fuel IS NOT DISTINCT FROM k.fuel)
SELECT fuel, 100 * gen / nullif(cap * hrs, 0) FROM m WHERE gen IS NOT NULL AND nullif(cap * hrs, 0) IS NOT NULL
