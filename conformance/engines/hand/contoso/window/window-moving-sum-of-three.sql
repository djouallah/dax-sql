-- Per price of VALUES(Price) (the blank row included, sorting first), the sum of the prices of the row before, itself and after.
WITH v AS (SELECT DISTINCT Price FROM Product UNION SELECT NULL),
t AS (SELECT Price, (SELECT sum(Price) FROM Product q WHERE q.Price = v.Price) AS own FROM v)
SELECT Price, sum(own) OVER (ORDER BY Price ASC NULLS FIRST ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING) FROM t
