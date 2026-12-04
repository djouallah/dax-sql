-- Customers with sales, each ranked against the German customers' sales (DESC, SKIP): 1 + Germans selling more.
WITH cs AS (SELECT c.Customer, c.Country, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey GROUP BY ALL)
SELECT a.Customer, a.s, 1 + (SELECT count(*) FROM cs b WHERE b.Country = 'Germany' AND b.s > a.s) FROM cs a
