-- Each product name's price, and its rank among the products' prices, descending and ascending.
-- Product is on the one side of sales_product (Direct Lake): VALUES(Product[Name]) has its blank
-- row too, whose price is blank, and so are its ranks.
WITH n AS (SELECT Name, max(Price) AS price FROM Product GROUP BY Name
           UNION ALL SELECT NULL, NULL)
SELECT Name, price,
       CASE WHEN price IS NOT NULL THEN (SELECT count(*) FROM Product p WHERE p.Price > n.price) + 1 END,
       CASE WHEN price IS NOT NULL THEN (SELECT count(*) FROM Product p WHERE p.Price < n.price) + 1 END
FROM n ORDER BY Name NULLS FIRST
