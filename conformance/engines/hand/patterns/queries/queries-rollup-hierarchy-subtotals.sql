-- 2023 sales and margin % by category and subcategory, with category subtotals and a grand total.
WITH s AS (
  SELECT c.Category, sc.Subcategory, s.Quantity * s."Net Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2023),
g AS (
  SELECT Category, Subcategory, grouping(Category) = 1 AS gt, grouping(Subcategory) = 1 AS st, sum(amt) AS amt, sum(cost) AS cost
  FROM s GROUP BY ROLLUP (Category, Subcategory))
SELECT Category, Subcategory, gt, st, amt, CASE WHEN amt <> 0 THEN (amt - cost) / amt END FROM g
ORDER BY gt DESC, Category, st DESC, Subcategory
