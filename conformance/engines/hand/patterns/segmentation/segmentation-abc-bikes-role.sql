-- Role Bikes: per visible (bike) product with sales: its sales, the cumulative share over bike products, its class.
WITH ps AS (SELECT p.Product, sum(s.Quantity * s."Net Price") AS s
            FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
            JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category k ON k.CategoryKey = sc.CategoryKey
            WHERE k.Category = 'Bikes' GROUP BY ALL),
c AS (SELECT Product, s, (SELECT sum(b.s) FROM ps b WHERE b.s >= a.s) / (SELECT sum(s) FROM ps) AS pct FROM ps a)
SELECT Product, s, pct, CASE WHEN pct <= 0.7 THEN 'A' WHEN pct <= 0.9 THEN 'B' ELSE 'C' END FROM c
