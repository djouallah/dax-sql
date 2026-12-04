SELECT (SELECT sum(s.Amount) FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey WHERE k.City = 'Paris')
