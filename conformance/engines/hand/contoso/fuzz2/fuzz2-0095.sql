-- The line value: quantity times the product's price, summed.
SELECT sum(s.Qty * p.Price) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
