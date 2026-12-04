-- France 2022: every subcategory (the Subcategory blank row too: VALUES is not filtered by the
-- fact), its sales, and its ascending DENSE and SKIP rank among all subcategories, blank as 0.
WITH s AS (
  SELECT p.SubcategoryKey, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s."Order Date"
  WHERE c.Country = 'France' AND d.Year = 2022),
sub AS (SELECT SubcategoryKey, Subcategory FROM Subcategory UNION ALL SELECT NULL, NULL),
v AS (SELECT b.Subcategory, (SELECT SUM(amt) FROM s WHERE s.SubcategoryKey IS NOT DISTINCT FROM b.SubcategoryKey) AS sales FROM sub b),
z AS (SELECT *, coalesce(sales, 0) AS x FROM v)
SELECT a.Subcategory, a.sales,
  1 + (SELECT count(DISTINCT b.x) FROM z b WHERE b.x < a.x),
  1 + (SELECT count(*) FROM z b WHERE b.x < a.x)
FROM z a ORDER BY a.Subcategory NULLS FIRST
