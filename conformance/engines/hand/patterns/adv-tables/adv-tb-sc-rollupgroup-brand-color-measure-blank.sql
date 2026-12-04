-- Accessories' margin and margin share per brand and color together, and in all.
SELECT p.Brand, p.Color, grouping(p.Brand) = 1 AS t,
  sum(sa.Quantity * (sa."Net Price" - sa."Unit Cost")),
  sum(sa.Quantity * (sa."Net Price" - sa."Unit Cost")) / NULLIF(sum(sa.Quantity * sa."Net Price"), 0)
FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
JOIN Category c ON c.CategoryKey = sc.CategoryKey
WHERE c.Category = 'Accessories'
GROUP BY GROUPING SETS ((p.Brand, p.Color), ())
ORDER BY t, p.Brand COLLATE en_us NULLS FIRST, p.Color COLLATE en_us NULLS FIRST
