-- Per price and city (each with the blank row): the best customer's sales; m1 is never blank, so
-- every pair is kept.
WITH pr AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
     c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     r AS (SELECT pr.Price, c.City,
             (SELECT max(t) FROM (SELECT sum(s.Amount) AS t FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
                JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
               WHERE p.Price = pr.Price AND cu.City = c.City GROUP BY cu.Customer)) AS m0
           FROM pr, c)
SELECT Price, City, m0, round(coalesce(m0, 0), 2) AS m1 FROM r
