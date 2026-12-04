-- The best customer's sales; the returns doubled plus the return count.
SELECT (SELECT max(a) FROM (SELECT c.Customer, sum(s.Amount) AS a FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY c.Customer)),
       coalesce((SELECT sum(ReturnQty) FROM Returns) * 2, 0) + (SELECT count(*) FROM Returns)
