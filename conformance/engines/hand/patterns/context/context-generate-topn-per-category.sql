-- Per category (Category's blank row included, whose only product is Product's blank row), its two
-- best-selling products.
WITH cats AS (SELECT DISTINCT Category AS cat FROM Category UNION ALL SELECT NULL),
prods AS (
  SELECT DISTINCT c.Category AS cat, p.Product FROM Product p
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  UNION ALL SELECT NULL, NULL),
ps AS (
  SELECT c.Category AS cat, p.Product, sum(sa.Quantity * sa."Net Price") AS a
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  GROUP BY c.Category, p.Product),
r AS (
  SELECT prods.cat, prods.Product, ps.a,
    rank() OVER (PARTITION BY prods.cat ORDER BY coalesce(ps.a, 0) DESC, prods.Product NULLS FIRST) AS rk
  FROM prods LEFT JOIN ps ON ps.cat IS NOT DISTINCT FROM prods.cat AND ps.Product IS NOT DISTINCT FROM prods.Product)
SELECT cat, Product, a FROM r WHERE rk <= 2
ORDER BY cat NULLS FIRST, a DESC NULLS LAST, Product NULLS FIRST
