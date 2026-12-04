-- the grand-total filter (Red) applies only to the total row
WITH s AS (SELECT p.Color, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT Color, false AS t, sum(Amount) FROM s GROUP BY Color
UNION ALL SELECT NULL, true, sum(Amount) FROM s WHERE Color IN ('Red')
ORDER BY t, Color NULLS FIRST
