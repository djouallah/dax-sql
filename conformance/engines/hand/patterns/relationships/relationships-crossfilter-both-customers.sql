-- By category: customers of the dimension reached from Sales (CROSSFILTER BOTH) and distinct
-- customer keys in Sales.
SELECT c.Category, COUNT(DISTINCT cu.CustomerKey), COUNT(DISTINCT s.CustomerKey)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
JOIN Category c ON c.CategoryKey = sc.CategoryKey
LEFT JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
GROUP BY c.Category
