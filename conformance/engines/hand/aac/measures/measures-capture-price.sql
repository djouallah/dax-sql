-- DIVIDE([Revenue], [Generation MWh]) per fuel over 2026-08-01..13: daily revenue and output up to
-- the newest whole day of fct_summary_daily, then the 5-minute MW (and MW x price) / 12.
WITH lw AS (SELECT max(date) AS d FROM fct_summary_daily),
dd AS (SELECT u.FuelSourceDescriptor AS fuel, sum(s.revenue) AS rev, sum(s.output_mwh) AS gen
       FROM fct_summary_daily s JOIN dim_duid u ON u.DUID = s.DUID
       WHERE s.date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' GROUP BY u.FuelSourceDescriptor),
ff AS (SELECT u.FuelSourceDescriptor AS fuel, CAST(sum(greatest(f.mw, 0) * f.price) AS DOUBLE) / 12 AS rev,
              CAST(sum(greatest(f.mw, 0)) AS DOUBLE) / 12 AS gen
       FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID, lw
       WHERE f.date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' AND f.date > lw.d GROUP BY u.FuelSourceDescriptor),
k AS (SELECT fuel FROM dd UNION SELECT fuel FROM ff),
m AS (SELECT k.fuel,
        CASE WHEN dd.rev IS NULL AND ff.rev IS NULL THEN NULL ELSE coalesce(dd.rev, 0) + coalesce(ff.rev, 0) END AS rev,
        CASE WHEN dd.gen IS NULL AND ff.gen IS NULL THEN NULL ELSE coalesce(dd.gen, 0) + coalesce(ff.gen, 0) END AS gen
      FROM k LEFT JOIN dd ON dd.fuel IS NOT DISTINCT FROM k.fuel LEFT JOIN ff ON ff.fuel IS NOT DISTINCT FROM k.fuel)
SELECT fuel, rev / nullif(gen, 0) FROM m WHERE rev IS NOT NULL AND nullif(gen, 0) IS NOT NULL
