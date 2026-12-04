-- Per year and quarter: buyers whose first order ever falls in the quarter, by the (customer, first date) pair and by the FILTER test.
WITH f AS (SELECT CustomerKey, min("Order Date") AS first FROM Sales GROUP BY ALL),
q AS (SELECT Year, Quarter, min(Date) AS lo FROM "Date" GROUP BY ALL),
x AS (SELECT d.Year, d.Quarter, s.CustomerKey, s."Order Date" AS od, f.first FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
      JOIN f ON f.CustomerKey = s.CustomerKey)
SELECT x.Year, x.Quarter,
       nullif(count(DISTINCT CustomerKey) FILTER (WHERE od = first), 0),
       nullif(count(DISTINCT CustomerKey) FILTER (WHERE first >= q.lo), 0)
FROM x JOIN q ON q.Year = x.Year AND q.Quarter = x.Quarter
GROUP BY x.Year, x.Quarter
HAVING count(DISTINCT CustomerKey) FILTER (WHERE od = first) > 0 OR count(DISTINCT CustomerKey) FILTER (WHERE first >= q.lo) > 0
ORDER BY x.Year, x.Quarter
