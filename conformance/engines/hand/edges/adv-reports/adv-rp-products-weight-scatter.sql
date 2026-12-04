-- per product (key, name; the blank row with the unknown keys' sales): total weight (quantity times
-- the product's weight), sales, the average list price of the products in scope
WITH pr AS (SELECT ProductKey, Product, Weight, "List Price" AS lp FROM Product UNION ALL SELECT NULL, NULL, NULL, NULL),
m AS (
  SELECT pr.ProductKey, pr.Product,
    (SELECT SUM(s.Quantity * pr.Weight) FROM Sales AS s
     WHERE s.ProductKey = pr.ProductKey
        OR (pr.ProductKey IS NULL AND (s.ProductKey IS NULL OR s.ProductKey NOT IN (SELECT ProductKey FROM Product WHERE ProductKey IS NOT NULL)))) AS w,
    (SELECT SUM(s.Quantity * s."Unit Price") FROM Sales AS s
     WHERE s.ProductKey = pr.ProductKey
        OR (pr.ProductKey IS NULL AND (s.ProductKey IS NULL OR s.ProductKey NOT IN (SELECT ProductKey FROM Product WHERE ProductKey IS NOT NULL)))) AS amt,
    CAST(pr.lp AS DOUBLE) AS avg_lp
  FROM pr
)
SELECT * FROM m WHERE w IS NOT NULL OR amt IS NOT NULL OR avg_lp IS NOT NULL
ORDER BY ProductKey NULLS FIRST, Product COLLATE en_us NULLS FIRST
