-- DIVIDE(SUMX(price * intervals), SUM(intervals)) per month
WITH m AS (SELECT d.month FROM dim_month d WHERE d.month > (SELECT max(month) FROM dim_month) - INTERVAL 3 MONTH)
-- currency / integer is currency: 4 decimals
SELECT m.month, round(sum(h.price * h.intervals)::DOUBLE / nullif(sum(h.intervals), 0), 4) AS v
FROM m JOIN fct_region_hourly h ON h.month = m.month
GROUP BY m.month HAVING v IS NOT NULL ORDER BY m.month
