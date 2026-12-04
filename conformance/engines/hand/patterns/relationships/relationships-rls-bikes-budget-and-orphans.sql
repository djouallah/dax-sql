-- Role Bikes: Category = Bikes filters Budget and, through Subcategory and Product, Sales. Every year
-- (the date table's blank row too) by the visible categories, since the visible lines are never blank.
WITH c AS (SELECT CategoryKey, Category FROM Category WHERE Category = 'Bikes'),
s AS (SELECT d.Year, c.Category, s.Quantity * s."Net Price" AS a
      FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN c USING (CategoryKey)
      LEFT JOIN "Date" d ON d.Date = s."Order Date"),
y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
b AS (SELECT d.Year, c.Category, sum(b.Budget) AS bud FROM Budget b JOIN c USING (CategoryKey)
      JOIN (SELECT DISTINCT YearMonth, Year FROM "Date") d USING (YearMonth) GROUP BY ALL)
SELECT y.Year, c.Category,
  (SELECT NULLIF(count(*), 0) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year AND s.Category = c.Category),
  (SELECT sum(a) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year AND s.Category = c.Category),
  (SELECT bud FROM b WHERE b.Year IS NOT DISTINCT FROM y.Year AND b.Category = c.Category),
  (SELECT count(*) FROM s)
FROM y CROSS JOIN c
ORDER BY y.Year NULLS FIRST, c.Category
