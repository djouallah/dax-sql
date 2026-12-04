-- Under the Bikes role (only Bikes categories, so only their subcategories, products and sales):
-- Category > Subcategory rows with subtotals and a total: sales, the share of all visible sales, and
-- the share of the row's orders that hold a Bikes line.
WITH f AS (
  SELECT c.Category AS cat, sc.Subcategory AS sub, s."Order Number" AS o, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Bikes'
), bo AS (SELECT DISTINCT o FROM f WHERE cat = 'Bikes'),
g AS (
  SELECT cat, sub, grouping(cat) = 1 AS rt, grouping(sub) = 1 AS st, SUM(amt) AS amt,
         COUNT(DISTINCT o) FILTER (WHERE o IN (SELECT o FROM bo)) AS bike_orders, COUNT(DISTINCT o) AS orders
  FROM f GROUP BY ROLLUP (cat, sub)
)
SELECT cat, sub, rt, st, amt, amt / (SELECT SUM(amt) FROM f), bike_orders / orders FROM g
ORDER BY rt DESC, cat, st DESC, sub
