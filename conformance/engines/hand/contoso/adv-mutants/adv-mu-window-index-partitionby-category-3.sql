-- Name x category key (with Product's blank row) and its quantity: per key, the first by quantity
-- (blank lowest) then name.
WITH t AS (SELECT DISTINCT Name, CategoryKey FROM Product UNION SELECT NULL, NULL),
q AS (SELECT t.*, (SELECT sum(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
                   WHERE p.Name IS NOT DISTINCT FROM t.Name AND p.CategoryKey IS NOT DISTINCT FROM t.CategoryKey) AS q FROM t),
r AS (SELECT *, row_number() OVER (PARTITION BY CategoryKey ORDER BY coalesce(q, 0), coalesce(Name, '')) AS rn FROM q)
SELECT Name, CategoryKey, q FROM r WHERE rn = 1 ORDER BY CategoryKey NULLS FIRST
