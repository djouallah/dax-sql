-- By category: sales, quantity times the product's list price, and lines with no product.
SELECT c.Category, sum(s.Quantity * s."Net Price"), sum(s.Quantity * p."Unit Price"), NULLIF(count(*) FILTER (WHERE p.ProductKey IS NULL), 0)
FROM Sales s LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey) LEFT JOIN Category c USING (CategoryKey)
GROUP BY ALL
