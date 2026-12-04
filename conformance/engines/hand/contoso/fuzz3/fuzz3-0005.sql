-- No filter: the first true branch of the SWITCH; sales times distinct customers.
SELECT CASE WHEN (SELECT sum(Qty) FROM Sales) > 0 THEN (SELECT min(ReturnQty) FROM Returns)
            WHEN coalesce((SELECT sum(ReturnQty) FROM Returns), 0) < 100 THEN (SELECT count(*) FROM Sales)
            ELSE (SELECT sum(Amount) FROM Sales) END,
       (SELECT sum(Amount) FROM Sales) * (SELECT count(DISTINCT CustomerKey) FROM Sales)
