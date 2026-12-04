-- Customer by category (blank rows too): over the year to the last date, the prices whose sales a year earlier pass 1000.
WITH c AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
k AS (SELECT DISTINCT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
l AS (SELECT max("Date") AS last FROM "Date"),
f AS (SELECT s.*, cu.Customer, p.CategoryKey, p.Price FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
      JOIN Product p ON p.ProductKey = s.ProductKey, l
      WHERE s.OrderDate + INTERVAL 1 YEAR BETWEEN date_trunc('year', l.last) AND l.last)
SELECT c.Customer, k.Category,
       (SELECT nullif(count(*), 0) FROM (SELECT f.Price FROM f WHERE f.Customer = c.Customer AND f.CategoryKey = k.CategoryKey
                                          GROUP BY f.Price HAVING sum(f.Amount) > 1000))
FROM c, k
