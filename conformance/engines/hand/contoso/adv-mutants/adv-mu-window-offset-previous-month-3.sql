-- By name (with Product's blank row): sales, and the sales of the next name by sales descending
-- (blank lowest), then name.
WITH k AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
m AS (SELECT k.Name, (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
        WHERE p.Name IS NOT DISTINCT FROM k.Name) AS s FROM k),
g AS (SELECT Name, s, lead(s) OVER (ORDER BY coalesce(s, 0) DESC, coalesce(Name, '')) AS nxt FROM m)
SELECT * FROM g WHERE s IS NOT NULL OR nxt IS NOT NULL ORDER BY Name NULLS FIRST
