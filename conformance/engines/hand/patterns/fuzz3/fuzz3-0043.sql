-- m0: ALLSELECTED(Sales) clears every filter of the expanded Sales (Subcategory and City included)
-- and Budget is filtered by neither: MAX of (Sales has rows: the orders) and the smallest budget.
-- m1: per (subcategory, city), when there are sales, the length of the subcategory's product names
-- joined with ','; else 0. Every subcategory x city, blank rows too.
WITH sw AS (SELECT CASE WHEN (SELECT count(*) FROM Sales) > 0 THEN (SELECT count(DISTINCT "Order Number") FROM Sales) END AS a),
m0 AS (SELECT CASE WHEN a IS NULL OR a < (SELECT min(Budget) FROM Budget) THEN (SELECT min(Budget) FROM Budget) ELSE a END AS v FROM sw),
sc AS (SELECT SubcategoryKey AS k, Subcategory FROM Subcategory UNION ALL SELECT NULL, NULL),
ci AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
names AS (SELECT SubcategoryKey AS k, sum(length(Product)) + count(*) - 1 AS len FROM Product GROUP BY 1),
has AS (SELECT DISTINCT p.SubcategoryKey AS k, c.City FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
        JOIN Customer c ON c.CustomerKey = s.CustomerKey)
SELECT sc.Subcategory, ci.City, m0.v,
  CASE WHEN EXISTS (SELECT 1 FROM has WHERE has.k = sc.k AND has.City = ci.City) THEN (SELECT len FROM names WHERE names.k = sc.k) ELSE 0 END
FROM sc CROSS JOIN ci, m0
