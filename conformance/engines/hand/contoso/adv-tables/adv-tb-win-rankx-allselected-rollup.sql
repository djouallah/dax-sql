-- RANKX is never blank: every name of ALLSELECTED (Product's blank row too) has a row
WITH n AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
a AS (SELECT p.Name, sum(s.Amount) AS s FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name),
v AS (SELECT n.Name, a.s FROM n LEFT JOIN a ON a.Name IS NOT DISTINCT FROM n.Name),
rows AS (SELECT Name, false AS t, s FROM v UNION ALL SELECT NULL, true, (SELECT sum(Amount) FROM Sales))
SELECT r.Name, r.t, r.s, 1 + (SELECT count(*) FROM v WHERE coalesce(v.s, 0) > coalesce(r.s, 0)) FROM rows r ORDER BY r.t, r.Name NULLS FIRST
