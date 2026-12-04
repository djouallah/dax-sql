-- Returns grouped by their product's category.
SELECT c.Category, coalesce(sum(r.ReturnQty), 0)
FROM Returns r LEFT JOIN Product p ON p.ProductKey = r.ProductKey LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey
GROUP BY c.Category
