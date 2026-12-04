-- A filter on the Ordinal column alone selects no item: each ordinal row (the model's six items)
-- shows the plain measures of 2024.
WITH cur AS (SELECT sum(s.Amount) AS a, sum(s.Qty) AS q FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2024)
SELECT o.ord, cur.a, cur.q FROM (VALUES (0), (1), (2), (3), (4), (5)) o(ord), cur
WHERE cur.a IS NOT NULL OR cur.q IS NOT NULL ORDER BY o.ord
