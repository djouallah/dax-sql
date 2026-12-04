-- Every price x name (blank rows too): the best customer's (blank row too) sales of products with both.
WITH pr AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
nm AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL)
SELECT pr.Price, nm.Name,
  (SELECT max(t) FROM (SELECT c.Customer, sum(s.Amount) AS t FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer c USING (CustomerKey)
     WHERE p.Price IS NOT DISTINCT FROM pr.Price AND p.Name IS NOT DISTINCT FROM nm.Name GROUP BY c.Customer))
FROM pr, nm
