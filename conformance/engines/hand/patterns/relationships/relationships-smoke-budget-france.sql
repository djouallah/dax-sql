-- Role France: budget is not filtered; sales are French customers' only. Year by category.
WITH cat AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
b AS (SELECT d.Year, b.CategoryKey, sum(b.Budget) AS bud FROM Budget b JOIN (SELECT DISTINCT YearMonth, Year FROM "Date") d USING (YearMonth) GROUP BY ALL),
s AS (SELECT d.Year, c.CategoryKey, sum(s.Quantity * s."Net Price") AS a
      FROM Sales s JOIN Customer cu USING (CustomerKey) LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey)
      LEFT JOIN Category c USING (CategoryKey) LEFT JOIN "Date" d ON d.Date = s."Order Date"
      WHERE cu.Country = 'France' GROUP BY ALL),
r AS (SELECT y.Year, cat.Category,
        (SELECT bud FROM b WHERE b.Year IS NOT DISTINCT FROM y.Year AND b.CategoryKey IS NOT DISTINCT FROM cat.CategoryKey) AS bud,
        (SELECT a FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year AND s.CategoryKey IS NOT DISTINCT FROM cat.CategoryKey) AS a
      FROM y CROSS JOIN cat)
SELECT * FROM r WHERE COALESCE(bud, a) IS NOT NULL
ORDER BY Year NULLS FIRST, Category NULLS FIRST
