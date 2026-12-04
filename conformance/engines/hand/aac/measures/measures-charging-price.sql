SELECT DUID, CAST(sum(least(mw, 0) * price) AS DOUBLE) / nullif(sum(least(mw, 0)), 0) FROM fct_summary
WHERE date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' GROUP BY DUID
HAVING nullif(sum(least(mw, 0)), 0) IS NOT NULL
