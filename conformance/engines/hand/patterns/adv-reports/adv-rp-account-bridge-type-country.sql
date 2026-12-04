-- Accounts page under Country = Germany, by Account Type with a total row.
WITH cust AS (SELECT CustomerKey FROM Customer WHERE Country = 'Germany'),
custsales AS (SELECT DISTINCT CustomerKey FROM Sales WHERE CustomerKey IN (SELECT CustomerKey FROM cust)),
held AS (SELECT DISTINCT a.AccountKey, a."Account Type" FROM Account a JOIN AccountCustomer ac USING (AccountKey)
         WHERE ac.CustomerKey IN (SELECT CustomerKey FROM cust)),
withsales AS (SELECT DISTINCT a.AccountKey, a."Account Type" FROM Account a JOIN AccountCustomer ac USING (AccountKey)
         WHERE ac.CustomerKey IN (SELECT CustomerKey FROM custsales)),
-- each account: sales of the German customers holding it
acct AS (SELECT a.AccountKey, a."Account Type",
                (SELECT sum(s.Quantity * s."Net Price") FROM Sales s
                 WHERE s.CustomerKey IN (SELECT ac.CustomerKey FROM AccountCustomer ac WHERE ac.AccountKey = a.AccountKey)
                   AND s.CustomerKey IN (SELECT CustomerKey FROM cust)) AS amt
         FROM Account a),
types AS (SELECT DISTINCT "Account Type" AS t FROM Account),
g AS (
  SELECT t, false AS tot,
         (SELECT count(*) FROM held WHERE "Account Type" = t) AS h,
         (SELECT count(*) FROM withsales WHERE "Account Type" = t) AS w,
         (SELECT sum(amt) FROM acct WHERE "Account Type" = t) AS s
  FROM types
  UNION ALL
  SELECT NULL, true, (SELECT count(*) FROM held), (SELECT count(*) FROM withsales), (SELECT sum(amt) FROM acct))
SELECT t, tot, nullif(h, 0), nullif(w, 0), s FROM g
WHERE nullif(h, 0) IS NOT NULL OR nullif(w, 0) IS NOT NULL OR s IS NOT NULL
ORDER BY tot DESC, t
