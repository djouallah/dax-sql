-- GENERATEALL: each CityTarget row with its matching customers (or one blank customer); per distinct
-- (CustomerKey, Target), Target Total over the CityTarget rows whose (City, Target) pairs come with it
WITH v1 AS (
  SELECT t.City AS f_city, t.Target AS f_target, c.CustomerKey AS o_key
  FROM CityTarget t LEFT JOIN Customer c ON lower(t.City) = lower(c.City)
), v2 AS (
  SELECT DISTINCT o_key, f_target FROM v1
)
SELECT v2.o_key, v2.f_target,
  (SELECT sum(t.Target) FROM CityTarget t
   WHERE EXISTS (SELECT 1 FROM v1
                 WHERE NOT (v1.f_city IS NULL AND v1.f_target IS NULL)
                   AND v1.o_key IS NOT DISTINCT FROM v2.o_key
                   AND v1.f_target IS NOT DISTINCT FROM v2.f_target
                   AND lower(v1.f_city) = lower(t.City) AND v1.f_target = t.Target)) AS v
FROM v2
