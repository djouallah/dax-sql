-- Sales by category and colour (combinations with sales), each colour's gap to the previous one
-- (sales DESC, colour ASC) and to the first one of its category.
WITH s AS (
  SELECT k.Category, p.Color, sum(x.Quantity * x."Net Price") AS amt
  FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey LEFT JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  LEFT JOIN Category k ON k.CategoryKey = sc.CategoryKey GROUP BY ALL),
w AS (
  SELECT *, lag(amt) OVER (PARTITION BY Category ORDER BY amt DESC, Color COLLATE en_us) AS prev,
    first_value(amt) OVER (PARTITION BY Category ORDER BY amt DESC, Color COLLATE en_us) AS best FROM s)
SELECT Category, Color, amt, prev - amt, best - amt FROM w
ORDER BY Category COLLATE en_us NULLS FIRST, amt DESC, Color COLLATE en_us NULLS FIRST
