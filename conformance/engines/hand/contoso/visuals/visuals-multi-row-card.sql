-- Red and Blue products: amount, orders, distinct customers, returned over quantity.
WITH p AS (SELECT ProductKey FROM Product WHERE Color IN ('Red', 'Blue')),
     s AS (SELECT * FROM Sales WHERE ProductKey IN (SELECT ProductKey FROM p))
SELECT (SELECT sum(Amount) FROM s), (SELECT nullif(count(*), 0) FROM s), (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM s),
       (SELECT sum(ReturnQty) FROM Returns WHERE ProductKey IN (SELECT ProductKey FROM p)) / nullif((SELECT sum(Qty) FROM s), 0)
