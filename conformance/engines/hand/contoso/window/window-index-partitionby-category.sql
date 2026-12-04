-- Per CategoryKey of ALL(Name, CategoryKey, Price) (the blank row its own partition), the cheapest row.
WITH p AS (SELECT DISTINCT Name, CategoryKey, Price FROM Product UNION SELECT NULL, NULL, NULL),
r AS (SELECT *, row_number() OVER (PARTITION BY CategoryKey ORDER BY Price ASC NULLS FIRST, Name ASC NULLS FIRST) AS i FROM p)
SELECT Name, CategoryKey, Price FROM r WHERE i = 1
