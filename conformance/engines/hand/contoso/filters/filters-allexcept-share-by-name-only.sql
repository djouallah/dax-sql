-- Per product name: its sales over all sales; names with no sales are blank and dropped.
SELECT p.Name, sum(s.Amount) / (SELECT sum(Amount) FROM Sales)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name
