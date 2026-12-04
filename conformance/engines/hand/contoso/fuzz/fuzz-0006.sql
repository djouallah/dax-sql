-- Customer by black or blue product name: the order count when it has orders over 100, else its 2024 sales.
WITH c AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL),
n AS (SELECT DISTINCT Name FROM Product WHERE Color IN ('Black', 'Blue')),
yr AS (SELECT max("Date") AS last FROM "Date"),
f AS (SELECT cu.Customer, p.Name, s.* FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
      JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color IN ('Black', 'Blue')),
r AS (
  SELECT c.Customer, n.Name,
         CASE WHEN (SELECT count(*) FROM f WHERE f.Customer = c.Customer AND f.Name = n.Name AND f.Amount > 100) > 0
              THEN (SELECT count(*) FROM f WHERE f.Customer = c.Customer AND f.Name = n.Name)
              ELSE (SELECT sum(f.Amount) FROM f, yr WHERE f.Customer = c.Customer AND f.Name = n.Name
                    AND f.OrderDate BETWEEN date_trunc('year', yr.last) AND yr.last) END AS m0
  FROM c, n)
SELECT * FROM r WHERE m0 IS NOT NULL
