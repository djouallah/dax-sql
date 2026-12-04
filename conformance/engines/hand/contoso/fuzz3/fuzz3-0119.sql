-- Each category (its blank row included) by each quarter (blank row included): the average price of
-- the category's products; Date does not reach Product.
WITH c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL)
SELECT c.Category, q.Quarter,
  (SELECT avg(p.Price) FROM Product p WHERE p.CategoryKey = c.CategoryKey) AS m0
FROM c, q
