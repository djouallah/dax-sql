-- The union of every name's previous one in ALL(Name) (the blank row first): every row but the last; their sales.
WITH n AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
o AS (SELECT Name, row_number() OVER (ORDER BY Name ASC NULLS FIRST) AS i, count(*) OVER () AS c FROM n),
k AS (SELECT Name FROM o WHERE i < c)
SELECT sum(s.Amount) FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
WHERE p.Name IN (SELECT Name FROM k WHERE Name IS NOT NULL)
   OR (p.ProductKey IS NULL AND EXISTS (SELECT 1 FROM k WHERE Name IS NULL))
