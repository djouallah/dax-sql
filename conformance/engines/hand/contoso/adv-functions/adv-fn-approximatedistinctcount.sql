-- Distinct customers of the sales by order year: exact and approximate. Years without sales
-- (and the Date blank row, which no sale reaches) have blank measures and are dropped.
SELECT d.Year, count(DISTINCT s.CustomerKey), approx_count_distinct(s.CustomerKey)
FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate
GROUP BY d.Year
ORDER BY d.Year
