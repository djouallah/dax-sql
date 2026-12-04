-- Account filters AccountCustomer, which filters Customer (both directions), which filters Sales.
-- The total row has no filter on the bridge: all sales, all customers, all holdings.
WITH held AS (
  SELECT DISTINCT a."Account Type", ac.CustomerKey
  FROM AccountCustomer ac JOIN Account a ON a.AccountKey = ac.AccountKey),
     by_type AS (
  SELECT h."Account Type", SUM(s.Quantity * s."Net Price") AS amt, COUNT(DISTINCT s.CustomerKey) AS n
  FROM held h JOIN Sales s ON s.CustomerKey = h.CustomerKey GROUP BY h."Account Type"),
     holders AS (
  SELECT a."Account Type", COUNT(*) AS n
  FROM AccountCustomer ac JOIN Account a ON a.AccountKey = ac.AccountKey GROUP BY a."Account Type"),
     types AS (SELECT DISTINCT "Account Type" FROM Account)
SELECT t."Account Type", false, b.amt, b.n, h.n
FROM types t LEFT JOIN by_type b ON b."Account Type" = t."Account Type"
LEFT JOIN holders h ON h."Account Type" = t."Account Type"
WHERE b.amt IS NOT NULL OR b.n IS NOT NULL OR h.n IS NOT NULL
UNION ALL
SELECT NULL, true, (SELECT SUM(Quantity * "Net Price") FROM Sales),
       (SELECT COUNT(DISTINCT CustomerKey) FROM Sales), (SELECT COUNT(*) FROM AccountCustomer)
