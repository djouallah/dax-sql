-- Products whose (Category, Color) is one of the pairs; Sales Amount by name with a grand total.
WITH t(Category, Color) AS (VALUES ('Bikes', 'Red'), ('Clothing', 'Blue'))
SELECT p.Name, grouping(p.Name) = 1 AS gt, sum(s.Amount)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
JOIN t ON t.Category = c.Category AND t.Color = p.Color
GROUP BY ROLLUP (p.Name)
ORDER BY gt DESC, p.Name
