-- Per name of VALUES(Name) (the blank row included): its band, its sales, and its rank inside its own partition (one row): 1.
WITH p AS (SELECT ProductKey, Name, Price FROM Product UNION ALL SELECT NULL, NULL, NULL),
t AS (SELECT Name, CASE WHEN coalesce(max(Price), 0) >= 100 THEN 'High' END AS band,
        (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey IN (SELECT ProductKey FROM p p2 WHERE p2.Name = p.Name)
          OR (p.Name IS NULL AND s.ProductKey NOT IN (SELECT ProductKey FROM Product))) AS s
      FROM p GROUP BY Name)
SELECT Name, band, s, dense_rank() OVER (PARTITION BY Name ORDER BY s DESC NULLS LAST) FROM t
