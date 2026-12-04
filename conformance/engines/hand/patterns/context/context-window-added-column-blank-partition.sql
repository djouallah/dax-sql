-- SUMMARIZE(Sales) by category and year with sales; rank and offsets per category (blank category its own partition).
-- OFFSET's order by [@Sales] DESC is made unique by the remaining columns (category, year) ascending.
WITH t AS (
    SELECT c.Category, d.Year, sum(s.Quantity * s."Net Price") AS sales
    FROM Sales s
    LEFT JOIN Product p ON p.ProductKey = s.ProductKey
    LEFT JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
    LEFT JOIN Category c ON c.CategoryKey = sc.CategoryKey
    LEFT JOIN "Date" d ON d.Date = s."Order Date"
    GROUP BY c.Category, d.Year
)
SELECT Category, Year, sales,
    dense_rank() OVER (PARTITION BY Category ORDER BY sales DESC),
    lead(sales) OVER (PARTITION BY Category ORDER BY sales DESC, Year ASC NULLS FIRST),
    lag(sales) OVER (PARTITION BY Category ORDER BY Year ASC NULLS FIRST)
FROM t
ORDER BY Category NULLS FIRST, Year NULLS FIRST
