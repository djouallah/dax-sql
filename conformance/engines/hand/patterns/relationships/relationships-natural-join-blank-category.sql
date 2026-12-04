-- Every category (the blank row too) with its 2024 budget, joined to the sales by category of 2023-05-17.
WITH cat AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
b AS (SELECT cat.Category, (SELECT sum(b.Budget) FROM Budget b WHERE b.CategoryKey = cat.CategoryKey AND b.YearMonth IN (SELECT YearMonth FROM "Date" WHERE Year = 2024)) AS bud FROM cat),
s AS (SELECT c.Category, sum(s.Quantity * s."Net Price") AS a
      FROM Sales s LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey) LEFT JOIN Category c USING (CategoryKey)
      WHERE s."Order Date" = DATE '2023-05-17' GROUP BY ALL)
SELECT b.Category, b.bud, s.a FROM b LEFT JOIN s ON s.Category IS NOT DISTINCT FROM b.Category
ORDER BY b.Category NULLS FIRST
