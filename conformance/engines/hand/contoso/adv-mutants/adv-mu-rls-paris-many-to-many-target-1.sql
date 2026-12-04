-- Role Paris: Customer and, through the many-to-many on City, CityTarget hold Paris only.
WITH cu AS (SELECT * FROM Customer WHERE City = 'Paris'),
ct AS (SELECT * FROM CityTarget WHERE City IN (SELECT City FROM cu)),
g AS (SELECT t.City AS tc, c.Customer,
  (SELECT sum(x.Target) FROM ct x WHERE x.City = t.City AND x.City = c.City) AS t,
  (SELECT sum(s.Amount) FROM Sales s WHERE s.CustomerKey = c.CustomerKey) AS s
  FROM (SELECT DISTINCT City FROM ct) t, cu c)
SELECT * FROM g WHERE t IS NOT NULL OR s IS NOT NULL ORDER BY tc, Customer
