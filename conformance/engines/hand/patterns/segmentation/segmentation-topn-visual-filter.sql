-- The five customers with most sales (customer ASC on ties): each with sales and orders, and their total.
WITH cs AS (
  SELECT c.Customer, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey GROUP BY ALL),
top AS (SELECT Customer FROM cs ORDER BY s DESC, Customer COLLATE en_us LIMIT 5),
f AS (SELECT c.Customer, x.* FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey WHERE c.Customer IN (SELECT Customer FROM top))
SELECT Customer, grouping(Customer) = 1 AS t, sum(Quantity * "Net Price") AS s, count(DISTINCT "Order Number")
FROM f GROUP BY ROLLUP (Customer)
ORDER BY t DESC, s DESC, Customer COLLATE en_us
