-- Each customer (with Customer's blank row): Category is reached only with both relationships both ways.
WITH custs AS (SELECT CustomerKey, Customer FROM Customer UNION ALL SELECT NULL, NULL),
     n AS (SELECT count(*) AS n FROM Category)
SELECT c.Customer, n.n, n.n,
  nullif((SELECT count(DISTINCT p.CategoryKey) FROM Sales s JOIN Product p USING (ProductKey) JOIN Category k USING (CategoryKey) WHERE s.CustomerKey = c.CustomerKey), 0)
FROM custs c, n
ORDER BY c.Customer NULLS FIRST
