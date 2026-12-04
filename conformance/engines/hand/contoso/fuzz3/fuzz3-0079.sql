SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color = 'Red'
