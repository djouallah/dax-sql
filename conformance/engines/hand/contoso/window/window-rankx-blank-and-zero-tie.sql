-- RANKX ascending of Floored (a sale under 200 is 0) over ALL(Name) (the blank row included): blank and 0 tie; SKIP and DENSE.
WITH p AS (SELECT ProductKey, Name FROM Product UNION ALL SELECT NULL, NULL),
ps AS (SELECT Name, (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey
          OR (p.ProductKey IS NULL AND s.ProductKey NOT IN (SELECT ProductKey FROM Product))) AS s FROM p),
f AS (SELECT Name, CASE WHEN s IS NULL THEN 0 WHEN s < 200 THEN 0 ELSE s END AS v FROM ps)
SELECT Name, rank() OVER (ORDER BY v ASC), dense_rank() OVER (ORDER BY v ASC) FROM f
