-- Sales of quantity 2 or more by color; colors without any are removed.
SELECT p.Color, sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) WHERE s.Qty >= 2 GROUP BY ALL ORDER BY p.Color
