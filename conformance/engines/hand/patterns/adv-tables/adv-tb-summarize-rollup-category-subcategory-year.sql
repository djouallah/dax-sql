-- Sales per category, subcategory and year, with subtotals of each category and of all per year.
SELECT c.Category, sc.Subcategory, d.Year, sum(sa.Quantity * sa."Net Price"),
  grouping(sc.Subcategory) = 1 AS st, grouping(c.Category) = 1 AS ct
FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date"
JOIN Product p ON p.ProductKey = sa.ProductKey
JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
JOIN Category c ON c.CategoryKey = sc.CategoryKey
GROUP BY d.Year, ROLLUP (c.Category, sc.Subcategory)
ORDER BY d.Year, ct, c.Category COLLATE en_us NULLS FIRST, st, sc.Subcategory COLLATE en_us NULLS FIRST
