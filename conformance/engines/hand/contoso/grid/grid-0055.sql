SELECT c.Category, sum(r.ReturnQty)
FROM Returns r JOIN Product p ON r.ProductKey = p.ProductKey JOIN Category c ON p.CategoryKey = c.CategoryKey GROUP BY c.Category
