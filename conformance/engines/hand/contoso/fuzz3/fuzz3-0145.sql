-- Color Black: its sales (by ship date, Date not filtered) and its orders above 100.
WITH r AS (SELECT p.Color, sum(s.Amount) AS m0, NULLIF(count(*) FILTER (WHERE s.Amount > 100), 0) AS m1
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Black' GROUP BY p.Color)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
