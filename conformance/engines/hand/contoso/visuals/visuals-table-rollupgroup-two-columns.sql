SELECT c.Category, p.Color, grouping(c.Category) = 1 AS gt, sum(s.Amount), count(*)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
GROUP BY GROUPING SETS ((c.Category, p.Color), ())
ORDER BY gt DESC, c.Category, p.Color
