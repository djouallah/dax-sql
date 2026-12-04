-- Through the bridge: an account type filters accounts, the bridge, then customers, then sales.
WITH ct AS (SELECT DISTINCT a."Account Type", ac.CustomerKey FROM Account a JOIN AccountCustomer ac ON ac.AccountKey = a.AccountKey),
r AS (
  SELECT ct."Account Type", false AS t, count(DISTINCT s.CustomerKey) AS n, sum(s.Quantity * s."Net Price") AS amt
  FROM ct JOIN Sales s ON s.CustomerKey = ct.CustomerKey GROUP BY ct."Account Type"
  UNION ALL
  SELECT NULL, true, nullif(count(DISTINCT CustomerKey), 0), sum(Quantity * "Net Price") FROM Sales)
SELECT * FROM r WHERE n IS NOT NULL OR amt IS NOT NULL ORDER BY t, "Account Type"
