-- Quarter 1 of every year, categories Bikes and Clothing: the average over customers of their
-- distinct YearMonths with sales.
WITH s AS (SELECT s.CustomerKey, d.YearMonth FROM Sales s
  JOIN "Date" d ON d.Date = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Quarter IN (1) AND c.Category IN ('Bikes', 'Clothing'))
SELECT avg(n) FROM (SELECT CustomerKey, count(DISTINCT YearMonth) AS n FROM s GROUP BY CustomerKey)
