-- Total Quantity per subcategory; Metric with Quantity (order 1) picked is Total Quantity
SELECT p.Subcategory, SUM(s.Quantity) AS qty, SUM(s.Quantity) AS metric
FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
GROUP BY p.Subcategory
ORDER BY qty DESC, p.Subcategory IS NOT NULL, lower(p.Subcategory)
