-- Per name of ALL(Name) (the blank row included): its sales and dense rank by them descending, blanks last.
WITH p AS (SELECT ProductKey, Name FROM Product UNION ALL SELECT NULL, NULL),
ps AS (SELECT Name, (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey
          OR (p.ProductKey IS NULL AND s.ProductKey NOT IN (SELECT ProductKey FROM Product))) AS s FROM p)
SELECT Name, s, dense_rank() OVER (ORDER BY s DESC NULLS LAST) FROM ps
