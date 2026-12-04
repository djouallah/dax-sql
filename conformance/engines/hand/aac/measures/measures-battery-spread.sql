-- [Capture price] - [Charging price] per unit over 2026-08-01..13, when both are there.
WITH lw AS (SELECT max(date) AS d FROM fct_summary_daily),
dd AS (SELECT DUID, sum(revenue) AS rev, sum(output_mwh) AS gen FROM fct_summary_daily
       WHERE date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' GROUP BY DUID),
ff AS (SELECT f.DUID, CAST(sum(greatest(f.mw, 0) * f.price) AS DOUBLE) / 12 AS rev, CAST(sum(greatest(f.mw, 0)) AS DOUBLE) / 12 AS gen
       FROM fct_summary f, lw WHERE f.date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' AND f.date > lw.d GROUP BY f.DUID),
ch AS (SELECT DUID, CAST(sum(least(mw, 0) * price) AS DOUBLE) / nullif(sum(least(mw, 0)), 0) AS cp FROM fct_summary
       WHERE date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' GROUP BY DUID),
m AS (SELECT u.DUID,
        CASE WHEN dd.rev IS NULL AND ff.rev IS NULL THEN NULL ELSE coalesce(dd.rev, 0) + coalesce(ff.rev, 0) END AS rev,
        CASE WHEN dd.gen IS NULL AND ff.gen IS NULL THEN NULL ELSE coalesce(dd.gen, 0) + coalesce(ff.gen, 0) END AS gen, ch.cp
      FROM dim_duid u LEFT JOIN dd ON dd.DUID = u.DUID LEFT JOIN ff ON ff.DUID = u.DUID LEFT JOIN ch ON ch.DUID = u.DUID),
p AS (SELECT DUID, rev / nullif(gen, 0) AS sold, cp FROM m)
SELECT DUID, sold - cp FROM p WHERE sold IS NOT NULL AND cp IS NOT NULL
