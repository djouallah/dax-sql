SELECT f.DUID, round(avg(f.mw), 4) FROM fct_summary f
WHERE f.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'
GROUP BY f.DUID
