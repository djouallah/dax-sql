-- [Generation MW on an average day] per dim_time time: SUMX(MAX(mw, 0)) / distinct days, window 1-13 Aug (currency / integer: 4 decimals)
SELECT s.time, round(sum(greatest(coalesce(s.mw, 0), 0))::DOUBLE / count(DISTINCT s.date), 4)
FROM fct_summary s JOIN dim_time t ON t.time = s.time
WHERE s.date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13'
GROUP BY s.time
