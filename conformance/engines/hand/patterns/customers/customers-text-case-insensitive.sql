-- France and Germany: buyers, buyers in Paris or Berlin, female buyers, buyers in Lyon, and the key
-- of customer 007 (LOOKUPVALUE over the whole table).
SELECT c0.Country,
  (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.Country = c0.Country),
  (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.Country = c0.Country AND lower(c.City) IN ('paris', 'berlin')),
  (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.Country = c0.Country AND lower(c.Gender) = 'f'),
  (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.Country = c0.Country AND lower(c.City) = 'lyon'),
  (SELECT min(c.CustomerKey) FROM Customer c WHERE lower(c.Customer) = 'customer 007')
FROM (SELECT DISTINCT Country FROM Customer WHERE lower(Country) IN ('france', 'germany')) c0
ORDER BY c0.Country
