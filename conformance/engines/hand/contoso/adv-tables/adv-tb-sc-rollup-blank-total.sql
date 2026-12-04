-- Sales by color; the total's measure is blank (not in scope) and the row is removed.
SELECT p.Color, false, sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) GROUP BY ALL ORDER BY p.Color
