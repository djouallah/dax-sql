-- Per category and product with sales: the cumulative share and class within the category.
WITH ps AS (SELECT k.Category, p.Product, sum(s.Quantity * s."Net Price") AS s
            FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
            JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category k ON k.CategoryKey = sc.CategoryKey
            GROUP BY ALL),
c AS (SELECT Category, Product, s,
             (SELECT sum(b.s) FROM ps b WHERE b.Category = a.Category AND b.s >= a.s)
             / (SELECT sum(b.s) FROM ps b WHERE b.Category = a.Category) AS pct FROM ps a)
SELECT Category, Product, s, pct, CASE WHEN pct <= 0.7 THEN 'A' WHEN pct <= 0.9 THEN 'B' ELSE 'C' END FROM c
