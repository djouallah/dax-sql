-- Per color: its sales above 100; colors with none dropped.
SELECT p.Color, count(*) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE s.Amount > 100 GROUP BY p.Color
