-- RANKX over customers (blank row too) of Target Total (each customer's city's targets) for the
-- unfiltered total.
WITH cu AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
ct AS (SELECT cu.Customer, (SELECT sum(t.Target) FROM CityTarget t WHERE t.City IN (SELECT c.City FROM Customer c WHERE c.Customer IS NOT DISTINCT FROM cu.Customer)) AS t FROM cu),
tot AS (SELECT sum(Target) AS t FROM CityTarget)
SELECT (SELECT count(*) FROM Sales)::DOUBLE / nullif(tot.t, 0),
  (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color = 'Red'),
  (SELECT count(*) + 1 FROM ct WHERE coalesce(ct.t, 0) > coalesce(tot.t, 0))
FROM tot
