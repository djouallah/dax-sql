SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color = 'Red';
SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color = 'Blue';
SELECT count(*) FROM Product
