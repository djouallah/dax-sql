-- Per name (with Product's blank row): its colors (one), no filter of Color's own; Category is not
-- reached from Product, so it has every value.
WITH n AS (SELECT Name, Color FROM Product UNION ALL SELECT NULL, NULL)
SELECT n.Name,
  (SELECT COUNT(DISTINCT COALESCE(Color, '')) FROM n m WHERE m.Name IS NOT DISTINCT FROM n.Name) = 1,
  false, false,
  CASE WHEN (SELECT COUNT(DISTINCT COALESCE(Color, '')) FROM n m WHERE m.Name IS NOT DISTINCT FROM n.Name) = 1 THEN n.Color END,
  CASE WHEN (SELECT COUNT(*) FROM (SELECT Category FROM Category UNION SELECT NULL)) = 1 THEN (SELECT MIN(Category) FROM Category) ELSE 'none' END
FROM n ORDER BY n.Name NULLS FIRST
