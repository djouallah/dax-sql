-- One row: the total sales' dense rank among the names' values (each the same total, SUM is not a
-- measure), the order count when there is a return, the returns (no price in scope).
WITH t AS (SELECT sum(Amount) AS v FROM Sales),
vals AS (SELECT DISTINCT t.v FROM (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL) n, t)
SELECT 1 + (SELECT count(*) FROM vals WHERE coalesce(vals.v, 0) > coalesce(t.v, 0)),
       CASE WHEN (SELECT min(ReturnQty) FROM Returns) IS NULL THEN 0 ELSE (SELECT count(*) FROM Sales) END,
       (SELECT sum(ReturnQty) FROM Returns)
FROM t
