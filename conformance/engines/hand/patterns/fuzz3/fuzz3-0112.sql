-- The four products (Product's blank row too) of largest share of their orders holding a bike line,
-- ties by product name.
WITH p AS (SELECT ProductKey, Product FROM Product UNION ALL SELECT NULL, NULL),
     bike AS (SELECT DISTINCT s."Order Number" FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
              JOIN Category c ON c.CategoryKey = sc.CategoryKey WHERE c.Category = 'Bikes'),
     a AS (SELECT ProductKey, count(DISTINCT "Order Number") AS o,
                  count(DISTINCT "Order Number") FILTER (WHERE "Order Number" IN (SELECT "Order Number" FROM bike)) AS b
           FROM Sales GROUP BY 1)
SELECT p.Product, nullif(a.b, 0)::DOUBLE / nullif(a.o, 0) AS m0
FROM p LEFT JOIN a ON a.ProductKey = p.ProductKey
ORDER BY m0 DESC NULLS LAST, p.Product ASC NULLS FIRST LIMIT 4
