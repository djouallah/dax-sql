-- Bike sales per brand, the brand's rank by them (descending, skip; blank when unsold) and its
-- ascending dense rank among the brands selling bikes and Product's blank row (blank as 0).
WITH b AS (SELECT DISTINCT Brand FROM Product UNION ALL SELECT NULL),
amt AS (
  SELECT p.Brand, sum(sa.Quantity * sa."Net Price") AS s
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Bikes' GROUP BY p.Brand),
sel AS (
  SELECT DISTINCT p.Brand, a.s FROM Product p
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  LEFT JOIN amt a ON a.Brand = p.Brand
  WHERE c.Category = 'Bikes'
  UNION ALL SELECT NULL, NULL),
t AS (SELECT b.Brand, a.s FROM b LEFT JOIN amt a ON a.Brand IS NOT DISTINCT FROM b.Brand)
SELECT t.Brand, t.s,
  CASE WHEN t.s IS NOT NULL THEN 1 + (SELECT count(*) FROM sel WHERE coalesce(sel.s, 0) > t.s) END,
  1 + (SELECT count(DISTINCT coalesce(sel.s, 0)) FROM sel WHERE coalesce(sel.s, 0) < coalesce(t.s, 0))
FROM t ORDER BY t.Brand COLLATE en_us NULLS FIRST
