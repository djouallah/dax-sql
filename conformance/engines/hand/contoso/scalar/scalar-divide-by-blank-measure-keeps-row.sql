-- 1 / sales by product name; no sales is infinity, shown as 1E300. Product is on the one side of
-- relationships (Direct Lake): its blank row is a group too, with no sales.
WITH n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
a AS (SELECT p.Name, sum(s.Amount) AS amt FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name)
SELECT n.Name, CASE WHEN a.amt IS NULL OR a.amt = 0 THEN 1E300 ELSE least(1.0 / a.amt::DOUBLE, 1E300) END
FROM n LEFT JOIN a ON a.Name IS NOT DISTINCT FROM n.Name
