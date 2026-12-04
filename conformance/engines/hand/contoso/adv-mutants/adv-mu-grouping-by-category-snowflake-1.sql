-- Category x City (blank rows too): sales, and returns, which the city does not filter.
WITH cats AS (SELECT Category, CategoryKey FROM Category UNION ALL SELECT NULL, NULL),
cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
g AS (SELECT c.Category, ci.City,
  (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer u ON u.CustomerKey = s.CustomerKey
    WHERE p.CategoryKey IS NOT DISTINCT FROM c.CategoryKey AND u.City IS NOT DISTINCT FROM ci.City) AS s,
  (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey WHERE p.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS r
  FROM cats c, cities ci)
SELECT * FROM g WHERE s IS NOT NULL OR r IS NOT NULL ORDER BY Category NULLS FIRST, City NULLS FIRST
