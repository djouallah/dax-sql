-- RANKX ascending over ALL(Name) (the blank row included): a blank is 0, ahead of every positive value; SKIP and DENSE.
WITH p AS (SELECT ProductKey, Name FROM Product UNION ALL SELECT NULL, NULL),
ps AS (SELECT Name, coalesce((SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey
          OR (p.ProductKey IS NULL AND s.ProductKey NOT IN (SELECT ProductKey FROM Product))), 0) AS s FROM p)
SELECT Name, rank() OVER (ORDER BY s ASC), dense_rank() OVER (ORDER BY s ASC) FROM ps
