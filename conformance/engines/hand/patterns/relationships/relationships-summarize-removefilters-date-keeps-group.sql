-- SUMMARIZE's extension columns see the group's Sales rows, so removing the Date filters changes nothing.
WITH s AS (SELECT d.Year, c.Category, s.Quantity * s."Net Price" AS a
      FROM Sales s LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey) LEFT JOIN Category c USING (CategoryKey)
      LEFT JOIN "Date" d ON d.Date = s."Order Date")
SELECT Year, Category, sum(a), sum(a), sum(a), count(*) FROM s GROUP BY ALL
ORDER BY Year NULLS FIRST, Category NULLS FIRST
