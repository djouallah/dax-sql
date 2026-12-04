-- Per name (the blank row included): dense rank by sales descending (blanks last), row number by name (a blank first).
WITH p AS (SELECT ProductKey, Name FROM Product UNION ALL SELECT NULL, NULL),
ps AS (SELECT Name, (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey
          OR (p.ProductKey IS NULL AND s.ProductKey NOT IN (SELECT ProductKey FROM Product))) AS s FROM p)
SELECT Name, dense_rank() OVER (ORDER BY s DESC NULLS LAST), row_number() OVER (ORDER BY Name ASC NULLS FIRST) FROM ps
