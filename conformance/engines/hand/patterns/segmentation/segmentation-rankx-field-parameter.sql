-- The Metric field parameter's rows (from the model) by category (Category's blank row included):
-- categories (and the blank row, 0) ranked DENSE descending by the selected metric.
WITH m(Metric, ord) AS (VALUES ('Sales', 0), ('Margin', 1), ('Quantity', 2)),
k AS (SELECT Category FROM Category UNION ALL SELECT NULL),
cs AS (
  SELECT k.Category, sum(x.Quantity * x."Net Price") AS amt, sum(x.Quantity * x."Net Price") - sum(x.Quantity * x."Unit Cost") AS margin, sum(x.Quantity) AS qty
  FROM Sales x JOIN Product p ON p.ProductKey = x.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category k ON k.CategoryKey = sc.CategoryKey GROUP BY ALL),
v AS (
  SELECT m.Metric, k.Category,
    coalesce(CASE m.Metric WHEN 'Sales' THEN cs.amt WHEN 'Margin' THEN cs.margin WHEN 'Quantity' THEN cs.qty END, 0) AS x
  FROM m, k LEFT JOIN cs ON cs.Category IS NOT DISTINCT FROM k.Category)
SELECT Metric, Category, dense_rank() OVER (PARTITION BY Metric ORDER BY x DESC) FROM v
