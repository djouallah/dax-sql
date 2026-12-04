SELECT d.Quarter, p.Color, min(s.Qty) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY d.Quarter, p.Color
