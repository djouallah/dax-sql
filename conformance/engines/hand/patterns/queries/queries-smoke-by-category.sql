-- Sales, margin % and orders by category.
SELECT c.Category, sum(s.Quantity * s."Net Price"),
  (sum(s.Quantity * s."Net Price") - sum(s.Quantity * s."Unit Cost")) / nullif(sum(s.Quantity * s."Net Price"), 0),
  count(DISTINCT s."Order Number")
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
GROUP BY c.Category
