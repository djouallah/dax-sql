-- Per city (with Customer's blank row): the row context alone filters nothing (every customer and
-- the blank row); CALCULATE filters the city.
WITH c AS (SELECT Customer, City FROM Customer UNION ALL SELECT NULL, NULL),
k AS (SELECT DISTINCT City FROM c)
SELECT k.City,
  (SELECT COUNT(*) FROM c) = 1,
  (SELECT COUNT(*) FROM c WHERE c.City IS NOT DISTINCT FROM k.City) = 1,
  CASE WHEN (SELECT COUNT(*) FROM c WHERE c.City IS NOT DISTINCT FROM k.City) = 1
    THEN (SELECT MIN(Customer) FROM c WHERE c.City IS NOT DISTINCT FROM k.City) ELSE 'several' END,
  (SELECT NULLIF(COUNT(*), 0) FROM Customer WHERE Customer.City IS NOT DISTINCT FROM k.City),
  (SELECT NULLIF(COUNT(*), 0) FROM Customer)
FROM k ORDER BY k.City NULLS FIRST
