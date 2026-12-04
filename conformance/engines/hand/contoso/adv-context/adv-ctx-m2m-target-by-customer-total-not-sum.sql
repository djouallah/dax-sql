-- Target total once; per customer (with Customer's blank row) the target of its city; per city
-- (with the blank row) its target; Paris's customers each their city's target.
WITH c AS (SELECT Customer, City FROM Customer UNION ALL SELECT NULL, NULL),
tc AS (SELECT City, SUM(Target) AS t FROM CityTarget GROUP BY City),
pc AS (SELECT DISTINCT c.Customer, (SELECT SUM(tc.t) FROM tc WHERE tc.City IN (SELECT City FROM c x WHERE x.Customer IS NOT DISTINCT FROM c.Customer)) AS t FROM c),
pk AS (SELECT DISTINCT c.City, (SELECT SUM(tc.t) FROM tc WHERE tc.City = c.City) AS t FROM c)
SELECT (SELECT SUM(Target) FROM CityTarget),
  (SELECT SUM(t) FROM pc),
  (SELECT SUM(t) FROM pk),
  (SELECT SUM((SELECT SUM(tc.t) FROM tc WHERE tc.City IN (SELECT City FROM Customer x WHERE x.Customer = c.Customer AND x.City = 'Paris')))
     FROM (SELECT DISTINCT Customer FROM Customer WHERE City = 'Paris') c)
