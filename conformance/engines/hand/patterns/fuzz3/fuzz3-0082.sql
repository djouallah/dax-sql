-- Every category x color (each with its table's blank row), the sales amount of sales delivered on a
-- date of the Date table (TREATAS of every date: no date left out) for that category and color.
WITH cat AS (SELECT Category FROM Category UNION SELECT NULL),
     col AS (SELECT Color FROM Product UNION SELECT NULL),
     s AS (
  SELECT c.Category, p.Color, sum(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE s."Delivery Date" IN (SELECT "Date" FROM "Date")
  GROUP BY ALL)
SELECT cat.Category, col.Color, s.amt
FROM cat CROSS JOIN col
LEFT JOIN s ON s.Category IS NOT DISTINCT FROM cat.Category AND s.Color IS NOT DISTINCT FROM col.Color
