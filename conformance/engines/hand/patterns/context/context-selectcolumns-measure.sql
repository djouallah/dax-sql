-- Every country (the Customer blank row too): sales, customers, lines per customer.
WITH s AS (SELECT c.Country, s.CustomerKey, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey),
co AS (SELECT DISTINCT Country FROM Customer UNION SELECT NULL)
SELECT co.Country,
  (SELECT SUM(amt) FROM s WHERE s.Country IS NOT DISTINCT FROM co.Country),
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM s WHERE s.Country IS NOT DISTINCT FROM co.Country),
  (SELECT count(*) / NULLIF(count(DISTINCT CustomerKey), 0) FROM s WHERE s.Country IS NOT DISTINCT FROM co.Country)
FROM co
