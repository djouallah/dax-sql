-- Per quarter and price: the count of prices of over 100 products (none); the sales; the product count.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
pr AS (SELECT DISTINCT Price FROM Product UNION SELECT NULL),
r AS (
  SELECT q.Quarter, pr.Price,
         CASE WHEN (SELECT count(*) FROM Product p WHERE p.Price = pr.Price) > 100 THEN 1 END AS m0,
         (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
           WHERE d.Quarter = q.Quarter AND p.Price = pr.Price) AS m1,
         (SELECT nullif(count(*), 0) FROM Product p WHERE p.Price = pr.Price) AS m2
  FROM q, pr)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
