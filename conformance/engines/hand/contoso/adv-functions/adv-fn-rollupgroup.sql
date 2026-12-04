WITH f AS (
  SELECT d.Year, p.Color, s.Amount
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN "Date" d ON d.Date = s.OrderDate
)
SELECT Year, Color, SUM(Amount), GROUPING(Year) = 1, GROUPING(Color) = 1
FROM f GROUP BY GROUPING SETS ((Year, Color), ())
ORDER BY GROUPING(Year), Year NULLS FIRST, Color NULLS FIRST
