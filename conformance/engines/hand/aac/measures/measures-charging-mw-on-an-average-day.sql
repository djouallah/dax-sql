SELECT time, round(sum(least(mw, 0)) / nullif(count(DISTINCT date), 0), 4) FROM fct_summary
WHERE date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13' GROUP BY time
