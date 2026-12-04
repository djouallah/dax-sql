-- customers with sales (the ignored count does not keep a row), their sales and their row count
SELECT c.Customer, sum(s.Amount), (SELECT count(*) FROM Customer c2 WHERE c2.Customer = c.Customer)
FROM Customer c JOIN Sales s USING (CustomerKey) GROUP BY c.Customer HAVING sum(s.Amount) IS NOT NULL ORDER BY 1
