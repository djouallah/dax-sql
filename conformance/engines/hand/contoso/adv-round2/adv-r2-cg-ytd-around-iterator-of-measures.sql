-- By year and quarter: year-to-date sales through the quarter, summed over customers, the best
-- customer's, and the total.
WITH f AS (SELECT s.Amount, s.CustomerKey, d.Year, d.Quarter FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate),
yq AS (SELECT DISTINCT Year, Quarter FROM "Date"),
pc AS (SELECT yq.Year, yq.Quarter, f.CustomerKey, sum(f.Amount) AS v FROM yq JOIN f ON f.Year = yq.Year AND f.Quarter <= yq.Quarter
       GROUP BY ALL)
SELECT yq.Year, yq.Quarter, sum(pc.v), max(pc.v), sum(pc.v) FROM yq JOIN pc USING (Year, Quarter)
GROUP BY ALL ORDER BY 1, 2
