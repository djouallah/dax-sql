-- United States customers, Red products: per subcategory (and a total) the sales, the sales per
-- visible color over the selected colors (the same sales), and the share of the selection's sales.
WITH f AS (
  SELECT sc.Subcategory AS sub, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
  WHERE cu.Country = 'United States' AND p.Color = 'Red'
), g AS (
  SELECT sub, grouping(sub) = 1 AS rt, SUM(amt) AS amt FROM f GROUP BY ROLLUP (sub)
)
SELECT sub, rt, amt, amt, amt / (SELECT SUM(amt) FROM f) FROM g WHERE amt IS NOT NULL ORDER BY rt DESC, sub
