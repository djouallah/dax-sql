-- Subcategories (and Subcategory's blank row, which has no sales) with their sales and the share
-- of the total held by every subcategory selling at least as much. BLANK compares as 0, so the
-- blank row's running share counts every subcategory.
WITH sub AS (
  SELECT Subcategory AS sub FROM Subcategory UNION ALL SELECT NULL),
amt AS (
  SELECT sc.Subcategory AS sub, sum(sa.Quantity * sa."Net Price") AS s
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  GROUP BY sc.Subcategory),
t AS (SELECT sub.sub, amt.s FROM sub LEFT JOIN amt ON amt.sub IS NOT DISTINCT FROM sub.sub),
tot AS (SELECT sum(s) AS tot FROM t)
SELECT t.sub, t.s,
  (SELECT sum(x.s) FROM t x WHERE coalesce(x.s, 0) >= coalesce(t.s, 0)) / NULLIF(tot.tot, 0)
FROM t, tot
ORDER BY t.s DESC NULLS LAST
