-- Color = Black and Name = Jersey: both measures keep only the name filter.
SELECT (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name = 'Jersey'),
       (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name = 'Jersey')
