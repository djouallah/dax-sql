-- Category Bikes by each customer (with the Customer blank row): its products (Customer does not
-- reach Product).
WITH custs AS (SELECT Customer FROM Customer UNION ALL SELECT NULL)
SELECT c.Category, u.Customer, (SELECT count(*) FROM Product p WHERE p.CategoryKey = c.CategoryKey)
FROM Category c, custs u WHERE c.Category = 'Bikes'
