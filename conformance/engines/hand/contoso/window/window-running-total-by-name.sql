-- Per name of VALUES(Name) (the blank row included, first): the sales of every name up to it.
WITH p AS (SELECT ProductKey, Name FROM Product UNION ALL SELECT NULL, NULL),
ps AS (SELECT Name, (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey
          OR (p.ProductKey IS NULL AND s.ProductKey NOT IN (SELECT ProductKey FROM Product))) AS s FROM p)
SELECT Name, sum(s) OVER (ORDER BY Name ASC NULLS FIRST ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) FROM ps
