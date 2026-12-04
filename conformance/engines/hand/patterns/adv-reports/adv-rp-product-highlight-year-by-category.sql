-- Per year with sales: sales and margin, then the same for Clothing only (blank where none).
WITH f AS (
  SELECT d."Year" AS y, c.Category AS cat, s.Quantity * s."Net Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
), a AS (SELECT y, SUM(amt) AS amt, SUM(amt) - SUM(cost) AS mg FROM f GROUP BY y),
h AS (SELECT y, SUM(amt) AS amt, SUM(amt) - SUM(cost) AS mg FROM f WHERE cat = 'Clothing' GROUP BY y)
SELECT a.y, a.amt, a.mg, h.amt, h.mg FROM a LEFT JOIN h USING (y) ORDER BY a.y
