-- Role France: French customers and their sales only. Per band (every band kept): customers whose
-- all-time sales fall in it; through Sales both ways the customers are those with sales, and the
-- measure keeps only customers with sales anyway: the same count.
WITH cs AS (
  SELECT x.CustomerKey, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey
  WHERE c.Country = 'France' GROUP BY ALL),
g AS (SELECT g.Segment, (SELECT nullif(count(*), 0) FROM cs WHERE cs.s >= g."Min Sales" AND cs.s < g."Max Sales") AS n FROM Segments g)
SELECT Segment, n, n FROM g ORDER BY Segment COLLATE en_us
