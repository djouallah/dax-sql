-- Sales by category and subcategory, with category subtotals and a grand total, flagged.
SELECT c.Category, sc.Subcategory, sum(s.Quantity * s."Net Price"),
  grouping(sc.Subcategory) = 1, grouping(c.Category) = 1
FROM Sales s
JOIN Product p ON p.ProductKey = s.ProductKey
JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
JOIN Category c ON c.CategoryKey = sc.CategoryKey
GROUP BY ROLLUP (c.Category, sc.Subcategory)
