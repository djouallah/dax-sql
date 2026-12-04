-- SELECTEDVALUE with no filter: blank when the column (with the Direct Lake blank row) has several values.
WITH p AS (SELECT CASE WHEN count(DISTINCT Price) = 1 THEN min(Price) END AS v FROM Product),
c AS (SELECT CASE WHEN count(DISTINCT CustomerKey) = 1 THEN min(CustomerKey) END AS v FROM Customer)
SELECT p.v IS NOT DISTINCT FROM c.v::DOUBLE,
       NOT (5 IS NOT DISTINCT FROM NULL OR 5 IS NOT DISTINCT FROM p.v),
       (p.v IS NOT DISTINCT FROM 1 OR p.v IS NOT DISTINCT FROM c.v::DOUBLE),
       (5 IS NOT DISTINCT FROM NULL OR 5 IS NOT DISTINCT FROM p.v)
FROM p, c
