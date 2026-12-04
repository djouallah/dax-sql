SELECT sum(Amount) AS v FROM Sales s
WHERE (s.OrderDate, s.ShipDate, s.ProductKey, s.CustomerKey, s.Qty, s.Amount) IN (
  SELECT (f.OrderDate, f.ShipDate, f.ProductKey, f.CustomerKey, f.Qty, f.Amount)
  FROM Sales f LEFT JOIN "Date" o ON f.ShipDate = o."Date")
