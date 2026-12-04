-- Per year: customers with a Bikes line and a Helmets line in the year, and all buyers.
WITH lines AS (
  SELECT d.Year, s.CustomerKey, sc.Subcategory, cat.Category
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey),
both_ AS (
  SELECT Year, CustomerKey FROM lines WHERE Category = 'Bikes'
  INTERSECT
  SELECT Year, CustomerKey FROM lines WHERE Subcategory = 'Helmets')
SELECT l.Year, (SELECT nullif(count(*), 0) FROM both_ b WHERE b.Year = l.Year), count(DISTINCT l.CustomerKey)
FROM lines l GROUP BY l.Year ORDER BY l.Year
