-- Per city (Customer's blank row a group too): its sales, and the sales of every customer.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL)
SELECT c.City, (SELECT sum(s.Amount) FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey WHERE k.City IS NOT DISTINCT FROM c.City),
       (SELECT sum(Amount) FROM Sales)
FROM cities c
