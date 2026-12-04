-- Sales by year, category and color, with one subtotal per year for the (category, color) pair.
WITH s AS (SELECT d.Year, c.Category, p.Color, s.Amount FROM Sales s JOIN Product p USING (ProductKey) JOIN Category c USING (CategoryKey) JOIN "Date" d ON d."Date" = s.OrderDate)
SELECT * FROM (
  SELECT Year, Category, Color, sum(Amount) AS s, false AS sub FROM s GROUP BY Year, Category, Color
  UNION ALL
  SELECT Year, NULL, NULL, sum(Amount), true FROM s GROUP BY Year)
ORDER BY Year, sub, Category, Color
