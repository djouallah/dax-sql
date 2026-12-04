-- GROUPBY by color (over Sales, so only colors sold): the largest qty x price of the group's rows
SELECT p.Color, max(s.Qty * p.Price)
FROM Sales s LEFT JOIN Product p USING (ProductKey)
GROUP BY p.Color
ORDER BY p.Color NULLS FIRST
