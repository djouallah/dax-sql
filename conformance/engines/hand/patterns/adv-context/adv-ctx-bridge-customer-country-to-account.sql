-- Customer filters AccountCustomer but not Account (Account is on the bridge's one side); with
-- CROSSFILTER BOTH on the account key it reaches Account. Customer has its blank row (Direct Lake).
WITH countries AS (SELECT DISTINCT Country FROM Customer UNION ALL SELECT NULL),
bc AS (SELECT c.Country, ac.AccountKey FROM AccountCustomer ac JOIN Customer c ON c.CustomerKey = ac.CustomerKey)
SELECT k.Country,
  (SELECT count(*) FROM Account),
  (SELECT NULLIF(count(*), 0) FROM Account WHERE AccountKey IN (SELECT AccountKey FROM bc WHERE bc.Country IS NOT DISTINCT FROM k.Country)),
  (SELECT NULLIF(count(*), 0) FROM bc WHERE bc.Country IS NOT DISTINCT FROM k.Country),
  false
FROM countries k
ORDER BY k.Country NULLS FIRST
