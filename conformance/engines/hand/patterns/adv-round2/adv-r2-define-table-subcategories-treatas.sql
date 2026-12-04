-- The bike subcategories, as a filter on Subcategory: by year, their sales, how many they are, and
-- all sales.
WITH bs AS (SELECT DISTINCT sc.Subcategory FROM Subcategory sc JOIN Category c USING (CategoryKey) WHERE c.Category = 'Bikes'),
s AS (SELECT d.Year, sc.Subcategory, sa.Quantity * sa."Net Price" AS amt FROM Sales sa JOIN Product p USING (ProductKey)
      JOIN Subcategory sc USING (SubcategoryKey) JOIN "Date" d ON d."Date" = sa."Order Date"),
yrs AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
r AS (SELECT y.Year,
  (SELECT sum(amt) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year AND Subcategory IN (SELECT * FROM bs)) AS b,
  (SELECT count(*) FROM bs) AS n,
  (SELECT sum(amt) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year) AS a
  FROM yrs y)
SELECT * FROM r WHERE b IS NOT NULL OR n IS NOT NULL OR a IS NOT NULL ORDER BY Year NULLS FIRST
