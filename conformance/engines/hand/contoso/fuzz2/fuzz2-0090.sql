-- The largest quantity of a sale by any customer but Chloe; the best customer's sales.
SELECT (SELECT max(s.Qty) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.Customer <> 'Chloe'),
       (SELECT max(t) FROM (SELECT sum(s.Amount) AS t FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY c.Customer))
