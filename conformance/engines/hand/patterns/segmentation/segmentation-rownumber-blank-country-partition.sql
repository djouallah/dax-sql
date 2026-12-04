-- Country and customer combinations in Sales with their sales: the three best of each country (sales DESC, customer ASC).
WITH t AS (
  SELECT c.Country, c.Customer, sum(x.Quantity * x."Net Price") AS s FROM Sales x LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey GROUP BY ALL),
n AS (SELECT *, row_number() OVER (PARTITION BY Country ORDER BY s DESC, Customer COLLATE en_us NULLS FIRST) AS r FROM t)
SELECT Country, Customer, s, r FROM n WHERE r <= 3 ORDER BY Country COLLATE en_us NULLS FIRST, r
