-- generationOf, 3 days to 2026-08-11 (wind): fuel blank or Diesel, per interval
-- Grouped by fct_summary's own date and time: the 5-minute rows of the range, MW above / below zero.
SELECT CAST(s.date AS DATE) AS date, s.time, sum(greatest(s.mw, 0)) AS output, sum(least(s.mw, 0)) AS charging
FROM fct_summary s LEFT JOIN dim_duid d ON d.DUID = s.DUID
WHERE CAST(s.date AS DATE) >= DATE '2026-08-09' AND CAST(s.date AS DATE) <= DATE '2026-08-11' AND d.FuelSourceDescriptor = 'Wind' AND (d.FuelSourceDescriptor IS NULL OR d.FuelSourceDescriptor IN ('Diesel'))
GROUP BY ALL
ORDER BY date, s.time
