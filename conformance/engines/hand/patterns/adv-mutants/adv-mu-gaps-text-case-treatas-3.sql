-- IN, = and == compare text without regard to case; EXACT with it ('france' is no country)
WITH s AS (SELECT k.Country, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey)
SELECT
  (SELECT SUM(amt) FROM s WHERE lower(Country) = lower('FRANCE')),
  (SELECT SUM(amt) FROM s WHERE lower(Country) = lower('fRaNcE')),
  (SELECT SUM(amt) FROM s WHERE lower(Country) = lower('france')),
  (SELECT SUM(amt) FROM s WHERE Country = 'france'),
  (SELECT SUM(amt) FROM s WHERE lower(Country) = lower('France'))
