-- The item applied is the one the name column's filter selects: the ordinal filter alone applies none
-- (the category's 2024 sales); naming PY applies PY (2023); naming YTD applies YTD (the whole of
-- 2024), with the ordinal filter on or removed. No item is named YTD with ordinal 1: no rows.
WITH s AS (
  SELECT c.Category AS cat, d.Year AS y, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date"
  JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey),
g AS (SELECT cat, sum(amt) FILTER (WHERE y = 2023) AS py, sum(amt) FILTER (WHERE y = 2024) AS cur FROM s GROUP BY cat)
SELECT cat, cur, py, cur, cur, NULL::bigint FROM g
WHERE py IS NOT NULL OR cur IS NOT NULL
ORDER BY cat
