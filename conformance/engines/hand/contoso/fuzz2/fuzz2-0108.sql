-- Every customer (the blank row's included): all returns over its quantity (returns are not by
-- customer); its sales.
WITH g AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
sf AS (SELECT s.*, c.Customer FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey)
SELECT g.Customer,
       (SELECT sum(ReturnQty) FROM Returns) / nullif((SELECT sum(Qty) FROM sf WHERE sf.Customer = g.Customer), 0),
       (SELECT max(t) FROM (SELECT sum(Amount) AS t FROM sf WHERE sf.Customer = g.Customer GROUP BY Customer))
FROM g
