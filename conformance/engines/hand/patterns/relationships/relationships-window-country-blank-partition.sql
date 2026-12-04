-- 2024 sales by country and category, ranked within each country.
WITH t AS (SELECT cu.Country, c.Category, sum(s.Quantity * s."Net Price") AS sales
      FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" LEFT JOIN Customer cu USING (CustomerKey)
      LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey) LEFT JOIN Category c USING (CategoryKey)
      WHERE d.Year = 2024 GROUP BY ALL)
SELECT Country, Category, sales,
  dense_rank() OVER (PARTITION BY Country ORDER BY sales DESC),
  row_number() OVER (PARTITION BY Country ORDER BY sales DESC, Category ASC NULLS FIRST) AS rn,
  lead(sales) OVER (PARTITION BY Country ORDER BY sales DESC, Category ASC NULLS FIRST)
FROM t ORDER BY Country NULLS FIRST, rn
