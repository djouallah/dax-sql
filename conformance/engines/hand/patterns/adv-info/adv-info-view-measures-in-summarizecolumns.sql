-- SUMMARIZECOLUMNS(Category[Category], [Sales Amount], [Measures In Table]): the count of Sales' measures
-- (from the model) is never blank, so every Category value is kept, the blank row of Category (one side of
-- Subcategory) among them; Sales Amount by Sales -> Product -> Subcategory -> Category, a sale whose chain
-- breaks going to the blank row.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
n AS (SELECT json_array_length(t, '$.measures') AS n FROM tbl WHERE tname = 'Sales'),
cats AS (SELECT DISTINCT Category FROM Category UNION SELECT NULL),
sales AS (
  SELECT c.Category, sum(s.Quantity * s."Net Price") AS amount
  FROM Sales s
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  LEFT JOIN Category c ON c.CategoryKey = sc.CategoryKey
  GROUP BY c.Category)
SELECT g.Category, s.amount, n.n
FROM cats g CROSS JOIN n LEFT JOIN sales s ON s.Category IS NOT DISTINCT FROM g.Category
ORDER BY g.Category NULLS FIRST
