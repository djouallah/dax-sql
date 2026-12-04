-- German customers with sales: their sales and the sum over German customers selling at least as much.
WITH cs AS (
  SELECT c.Customer, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey
  WHERE c.Country = 'Germany' GROUP BY ALL)
SELECT a.Customer, a.s, (SELECT sum(b.s) FROM cs b WHERE b.s >= a.s) FROM cs a
ORDER BY a.s DESC, a.Customer COLLATE en_us
