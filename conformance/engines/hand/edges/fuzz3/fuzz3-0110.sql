-- filters: Country Netherlands (IN {zz-none, Netherlands} and the TREATAS kept); it reaches Store, the
-- profiles (one to one, both ways), sales and the customers (both ways). brand (all, with the blank) x
-- city x format, all of each with the blank (the filters do not cross to the groups; m1 never blank:
-- every combination):
-- m0 (no context transition: the countries visible, one, never more than 1) blank; m1 the quantity or 0
WITH cty AS (SELECT CountryKey FROM Country WHERE Country IN ('zz-none', 'Netherlands') AND Country IN ('Netherlands', 'United States')),
st AS (SELECT StoreKey FROM Store WHERE CountryKey IN (SELECT CountryKey FROM cty)),
s AS (
  SELECT p.Brand, c.City, sp.Format, s.Quantity
  FROM Sales s JOIN st ON st.StoreKey = s.StoreKey
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = s.StoreKey
),
brands AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
fmts AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
nc AS (SELECT COUNT(*) AS n FROM cty)
SELECT b.Brand, c.City, f.Format,
  CASE WHEN (SELECT n FROM nc) > 1 AND (SELECT MIN(Quantity) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand
       AND s.City IS NOT DISTINCT FROM c.City AND s.Format IS NOT DISTINCT FROM f.Format) > 1
       THEN (SELECT COUNT(DISTINCT Product) FROM Product) END AS m0,
  COALESCE((SELECT SUM(Quantity) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand AND s.City IS NOT DISTINCT FROM c.City
       AND s.Format IS NOT DISTINCT FROM f.Format), 0) AS m1
FROM brands b, cities c, fmts f
