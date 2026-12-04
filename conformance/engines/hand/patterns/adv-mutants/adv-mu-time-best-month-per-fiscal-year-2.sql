-- Role Bikes: Category filtered to Bikes, flowing to Subcategory, Product and Sales.
-- 'Date' has its blank row (Direct Lake, one side of relationships).
WITH fy AS (SELECT DISTINCT "Fiscal Year" AS fy FROM "Date" UNION ALL SELECT NULL),
m AS (SELECT DISTINCT "Fiscal Year" AS fy, "Year Month" AS ym FROM "Date" UNION ALL SELECT NULL, NULL),
s AS (SELECT d."Fiscal Year" AS fy, d."Year Month" AS ym, SUM(s."Quantity" * s."Net Price") AS amt
      FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
      JOIN Product p ON p."ProductKey" = s."ProductKey"
      JOIN Subcategory sc ON sc."SubcategoryKey" = p."SubcategoryKey"
      JOIN Category c ON c."CategoryKey" = sc."CategoryKey"
      WHERE c."Category" = 'Bikes'
      GROUP BY 1, 2),
r AS (SELECT m.fy, m.ym, s.amt,
             row_number() OVER (PARTITION BY m.fy ORDER BY s.amt DESC NULLS LAST, m.ym ASC NULLS FIRST) AS rn
      FROM m LEFT JOIN s ON s.fy = m.fy AND s.ym = m.ym)
SELECT fy.fy, r.ym, r.amt
FROM fy JOIN r ON r.fy IS NOT DISTINCT FROM fy.fy
WHERE r.rn <= 1
ORDER BY fy.fy NULLS FIRST, r.ym NULLS FIRST
