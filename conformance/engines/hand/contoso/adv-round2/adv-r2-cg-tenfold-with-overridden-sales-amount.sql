-- Sales Amount redefined as SUM(Qty) in the query; 2024 by item: Current, PY (2023), Tenfold (ten
-- times the model's Sales Amount, SUM(Amount), for Orders too).
WITH y AS (SELECT d.Year, sum(s.Qty) AS q, sum(s.Amount) AS a, count(*) AS n FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY d.Year)
SELECT 'Current', 0, q, n FROM y WHERE Year = 2024
UNION ALL SELECT 'PY', 2, q, n FROM y WHERE Year = 2023
UNION ALL SELECT 'Tenfold', 5, a * 10, a * 10 FROM y WHERE Year = 2024
ORDER BY 2
