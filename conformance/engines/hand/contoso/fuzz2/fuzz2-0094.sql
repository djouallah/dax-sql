-- Per category: the average return quantity; the top 3.
WITH g AS (SELECT DISTINCT Category FROM Category UNION SELECT NULL),
r AS (SELECT g.Category, (SELECT avg(x.ReturnQty) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey
                          JOIN Category c ON c.CategoryKey = p.CategoryKey WHERE c.Category = g.Category) AS m0 FROM g)
SELECT * FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 DESC) <= 3
