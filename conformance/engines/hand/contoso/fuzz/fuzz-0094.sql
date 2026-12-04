-- Per price (with the blank row): no context transition, so all sales (> 10 or not) decide for every
-- city; the count of cities with the blank row when they are over 10.
WITH p AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL)
SELECT p.Price,
       CASE WHEN (SELECT sum(Amount) FROM Sales) > 10 THEN (SELECT count(DISTINCT City) FROM Customer) + 1 END AS m0
FROM p
