-- Each joint account: its bridge rows, and the sales and orders of its holders (Account -> bridge
-- -> Customer both ways -> Sales).
WITH acc AS (SELECT AccountKey, Account FROM Account WHERE "Account Type" = 'Joint'),
     holders AS (
  SELECT a.Account, COUNT(*) AS n FROM acc a JOIN AccountCustomer ac ON ac.AccountKey = a.AccountKey GROUP BY a.Account),
     sales AS (
  SELECT a.Account, SUM(s.Quantity * s."Net Price") AS amt, COUNT(DISTINCT s."Order Number") AS orders
  FROM acc a JOIN (SELECT DISTINCT AccountKey, CustomerKey FROM AccountCustomer) ac ON ac.AccountKey = a.AccountKey
  JOIN Sales s ON s.CustomerKey = ac.CustomerKey GROUP BY a.Account),
     names AS (SELECT DISTINCT Account FROM acc)
SELECT n.Account, h.n, s.amt, s.orders
FROM names n LEFT JOIN holders h ON h.Account = n.Account LEFT JOIN sales s ON s.Account = n.Account
WHERE h.n IS NOT NULL OR s.amt IS NOT NULL OR s.orders IS NOT NULL
ORDER BY n.Account
