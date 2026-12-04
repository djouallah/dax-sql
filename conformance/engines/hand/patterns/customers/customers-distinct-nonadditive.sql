-- Per category: distinct buyers, and the sums of distinct buyers per subcategory and per product.
WITH x AS (
  SELECT cat.Category, sc.Subcategory, s.ProductKey, s.CustomerKey
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey),
bs AS (SELECT Category, Subcategory, count(DISTINCT CustomerKey) AS n FROM x GROUP BY ALL),
bp AS (SELECT Category, ProductKey, count(DISTINCT CustomerKey) AS n FROM x GROUP BY ALL)
SELECT Category, count(DISTINCT CustomerKey),
       (SELECT sum(n) FROM bs WHERE bs.Category = x.Category),
       (SELECT sum(n) FROM bp WHERE bp.Category = x.Category)
FROM x GROUP BY Category ORDER BY Category
