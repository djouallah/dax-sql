-- Per category (and a total): sales, the subcategory with the most sales (ties: by name), the dense
-- rank of the category's sales among all categories (Category's blank row included, as the lowest),
-- and the level label, which keeps every category row, the blank row too (Direct Lake).
WITH cats AS (
  SELECT Category AS cat FROM Category UNION ALL SELECT NULL
), subs AS (
  SELECT sc.Subcategory AS sub, c.Category AS cat, SUM(s.Quantity * s."Net Price") AS amt
  FROM Subcategory sc LEFT JOIN Category c ON c.CategoryKey = sc.CategoryKey
  LEFT JOIN Product p ON p.SubcategoryKey = sc.SubcategoryKey
  LEFT JOIN Sales s ON s.ProductKey = p.ProductKey
  GROUP BY sc.Subcategory, c.Category
), cs AS (
  SELECT c.cat, (SELECT SUM(amt) FROM subs WHERE subs.cat IS NOT DISTINCT FROM c.cat) AS amt FROM cats c
), rk AS (
  SELECT cat, amt, dense_rank() OVER (ORDER BY coalesce(amt, 0) DESC) AS rnk FROM cs
)
SELECT cat, rt, amt, best, rnk, lbl FROM (
  SELECT rk.cat, FALSE AS rt, rk.amt,
         (SELECT sub FROM subs WHERE subs.cat = rk.cat ORDER BY amt DESC NULLS LAST, sub LIMIT 1) AS best,
         rk.rnk, 'Category' AS lbl
  FROM rk
  UNION ALL
  SELECT NULL, TRUE, (SELECT SUM(amt) FROM subs),
         (SELECT sub FROM subs ORDER BY amt DESC NULLS LAST, sub LIMIT 1), NULL, 'Total'
)
ORDER BY rt DESC, cat NULLS FIRST
