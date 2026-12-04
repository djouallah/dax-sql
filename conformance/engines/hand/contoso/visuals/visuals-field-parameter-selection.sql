-- The field parameter's table is unrelated to Sales: Sales Amount by Color with a grand total.
SELECT p.Color, grouping(p.Color) = 1 AS gt, sum(s.Amount)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY ROLLUP (p.Color)
ORDER BY gt DESC, p.Color
