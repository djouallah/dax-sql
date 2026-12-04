-- No expression: the cross join of the two columns' values, each with its table's blank row
-- (Category: one side of product_category, Product: one side of sales_product).
SELECT c.Category, p.Color
FROM (SELECT Category FROM Category UNION SELECT NULL) c, (SELECT Color FROM Product UNION SELECT NULL) p
ORDER BY c.Category NULLS FIRST, p.Color NULLS FIRST
