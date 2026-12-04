SELECT sum(s.Amount) FILTER (WHERE p.Color IN ('Red', 'Black') AND p.Name IN ('Road Bike', 'Mountain Bike', 'Jersey', 'Cap')),
       sum(s.Amount) FILTER (WHERE p.Name IN ('Road Bike', 'Mountain Bike', 'Jersey', 'Cap'))
FROM Sales s JOIN Product p USING (ProductKey)
