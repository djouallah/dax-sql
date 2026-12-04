SELECT c.City,
  (SELECT sum(t.Target) FROM CityTarget t WHERE t.City = c.City),
  (SELECT sum(s.Qty) FROM Sales s JOIN Customer k ON s.CustomerKey = k.CustomerKey WHERE k.City = c.City)
FROM (SELECT DISTINCT City FROM Customer) c
