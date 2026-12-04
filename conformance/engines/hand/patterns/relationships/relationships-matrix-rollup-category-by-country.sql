-- 2024: category by customer country with totals on both axes.
WITH s AS (SELECT c.Category, cu.Country, s.Quantity * s."Net Price" AS a
      FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" LEFT JOIN Customer cu USING (CustomerKey)
      LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey) LEFT JOIN Category c USING (CategoryKey)
      WHERE d.Year = 2024)
SELECT Category, Country, GROUPING(Category) = 1 AS ct, GROUPING(Country) = 1 AS cyt, sum(a), count(*)
FROM s GROUP BY CUBE (Category, Country)
ORDER BY ct, Category NULLS FIRST, cyt, Country NULLS FIRST
