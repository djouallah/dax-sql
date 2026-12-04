-- Per name of VALUES(Name) (the blank row included), its dense rank by sales ascending, blanks last.
WITH p AS (SELECT ProductKey, Name FROM Product UNION ALL SELECT NULL, NULL),
ps AS (SELECT Name, (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey
          OR (p.ProductKey IS NULL AND s.ProductKey NOT IN (SELECT ProductKey FROM Product))) AS s FROM p)
SELECT Name, dense_rank() OVER (ORDER BY s ASC NULLS LAST) FROM ps
