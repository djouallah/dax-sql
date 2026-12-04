-- Distinct (Amount >= 1000, color) pairs of Sales.
SELECT DISTINCT s.Amount >= 1000 AS big, p.Color FROM Sales s JOIN Product p USING (ProductKey) ORDER BY big, p.Color
