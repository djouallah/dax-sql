WITH r AS (SELECT ProductKey, "List Price" AS price, rank() OVER (ORDER BY "List Price") AS r FROM Product)
SELECT ProductKey, price FROM r WHERE r <= 5
ORDER BY price, ProductKey
