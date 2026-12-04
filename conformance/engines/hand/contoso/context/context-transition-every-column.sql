-- Per customer: the sales of its city's customers; and of the customers with its name and city.
SELECT c.Customer,
  (SELECT sum(s.Amount) FROM Sales s JOIN Customer x USING (CustomerKey) WHERE x.City = c.City),
  (SELECT sum(s.Amount) FROM Sales s JOIN Customer x USING (CustomerKey) WHERE x.City = c.City AND x.Customer = c.Customer)
FROM Customer c
