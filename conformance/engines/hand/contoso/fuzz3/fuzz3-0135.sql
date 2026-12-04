-- Product's names and colors (its blank row included): its rows (0 when none), and the smallest
-- quantity sold in the second quarter counted down (Quarter 3 here).
WITH p AS (SELECT ProductKey, Name, Color FROM Product UNION ALL SELECT NULL, NULL, NULL),
qs AS (SELECT Quarter FROM (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL) ORDER BY Quarter DESC NULLS LAST LIMIT 1 OFFSET 1)
SELECT p.Name, p.Color,
  (SELECT count(*) FROM Product x WHERE x.Name IS NOT DISTINCT FROM p.Name AND x.Color IS NOT DISTINCT FROM p.Color AND p.ProductKey IS NOT NULL) AS m0,
  (SELECT min(s.Qty) FROM Sales s JOIN Product x ON x.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
     WHERE x.Name = p.Name AND x.Color = p.Color AND d.Quarter = (SELECT Quarter FROM qs)) AS m1
FROM p
