-- [Emissions t] per fuel over 2026-08-01..13: daily output x CO2eFactor up to the newest whole day
-- of fct_summary_daily, then the 5-minute MW x CO2eFactor / 12.
WITH lw AS (SELECT max(date) AS d FROM fct_summary_daily),
dd AS (SELECT u.FuelSourceDescriptor AS fuel, sum(s.output_mwh * u.CO2eFactor) AS em
       FROM fct_summary_daily s JOIN dim_duid u ON u.DUID = s.DUID
       WHERE s.date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' GROUP BY u.FuelSourceDescriptor),
ff AS (SELECT u.FuelSourceDescriptor AS fuel, round(sum(CAST(greatest(f.mw, 0) AS DOUBLE) * u.CO2eFactor) / 12, 4) AS em
       FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID, lw
       WHERE f.date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' AND f.date > lw.d GROUP BY u.FuelSourceDescriptor),
k AS (SELECT fuel FROM dd UNION SELECT fuel FROM ff),
m AS (SELECT k.fuel, CASE WHEN dd.em IS NULL AND ff.em IS NULL THEN NULL ELSE coalesce(dd.em, 0) + coalesce(ff.em, 0) END AS em
      FROM k LEFT JOIN dd ON dd.fuel IS NOT DISTINCT FROM k.fuel LEFT JOIN ff ON ff.fuel IS NOT DISTINCT FROM k.fuel)
SELECT fuel, em FROM m WHERE em IS NOT NULL
