-- Per category and year: sales and margin YoY % against the previous year, when both are non-blank
-- (twice for sales: the function and the model's measure).
WITH s AS (SELECT cat.Category, year(sa."Order Date") AS Year, sum(sa.Quantity * sa."Net Price") AS amt,
             sum(sa.Quantity * sa."Net Price") - sum(sa.Quantity * sa."Unit Cost") AS mg
           FROM Sales sa JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
           JOIN Category cat USING (CategoryKey) GROUP BY ALL),
y AS (SELECT DISTINCT Year FROM "Date"),
g AS (SELECT c.Category, y.Year, s.amt, s.mg FROM Category c CROSS JOIN y LEFT JOIN s USING (Category, Year)),
r AS (SELECT g.Category, g.Year,
  CASE WHEN g.amt IS NOT NULL AND p.amt IS NOT NULL AND p.amt <> 0 THEN (g.amt - p.amt) / p.amt END AS sy,
  CASE WHEN g.mg IS NOT NULL AND p.mg IS NOT NULL AND p.mg <> 0 THEN (g.mg - p.mg) / p.mg END AS my
  FROM g LEFT JOIN g p ON p.Category = g.Category AND p.Year = g.Year - 1)
SELECT Category, Year, sy, my, sy FROM r WHERE sy IS NOT NULL OR my IS NOT NULL ORDER BY Category, Year
