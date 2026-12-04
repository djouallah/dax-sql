-- By country: Customer does not filter Account (the bridge's Account relationship is one way) so
-- Accounts is every account; CROSSFILTER BOTH lets the holders' bridge rows reach Account. The
-- blank Customer row (Direct Lake) is a country too: no customers, but all the accounts.
WITH countries AS (SELECT DISTINCT Country FROM Customer UNION ALL SELECT NULL),
     cust AS (SELECT Country, COUNT(*) AS n FROM Customer GROUP BY Country),
     held AS (
  SELECT cu.Country, COUNT(DISTINCT ac.AccountKey) AS n
  FROM AccountCustomer ac JOIN Customer cu ON cu.CustomerKey = ac.CustomerKey
  JOIN Account a ON a.AccountKey = ac.AccountKey GROUP BY cu.Country)
SELECT c.Country, cust.n, (SELECT NULLIF(COUNT(*), 0) FROM Account), held.n
FROM countries c LEFT JOIN cust ON cust.Country IS NOT DISTINCT FROM c.Country
LEFT JOIN held ON held.Country IS NOT DISTINCT FROM c.Country
