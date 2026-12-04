-- Distinct buyers and products by city, country and in total.
WITH x AS (SELECT c.Country, c.City, s.CustomerKey, s.ProductKey FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey),
r AS (
  SELECT Country, City, false AS ct, false AS cit, count(DISTINCT CustomerKey) AS n, count(DISTINCT ProductKey) AS p FROM x GROUP BY Country, City
  UNION ALL
  SELECT Country, NULL, false, true, count(DISTINCT CustomerKey), count(DISTINCT ProductKey) FROM x GROUP BY Country
  UNION ALL
  SELECT NULL, NULL, true, true, count(DISTINCT CustomerKey), count(DISTINCT ProductKey) FROM x)
SELECT Country, City, ct, cit, n, p FROM r ORDER BY ct, Country, cit, City
