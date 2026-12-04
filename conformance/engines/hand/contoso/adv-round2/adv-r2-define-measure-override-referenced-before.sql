-- Sales Amount redefined in the query as SUM(Qty): the query's Double uses it; the model's measures
-- (Sales YTD, Share of Category, Best Customer Sales) keep SUM(Amount). By year.
WITH f AS (SELECT s.Qty, s.Amount, s.CustomerKey, d.Year FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate),
pc AS (SELECT Year, CustomerKey, sum(Amount) AS v FROM f GROUP BY ALL)
SELECT Year, sum(Qty) * 2, sum(Amount), sum(Amount) / sum(Amount), (SELECT max(v) FROM pc WHERE pc.Year = f.Year)
FROM f GROUP BY Year ORDER BY Year
