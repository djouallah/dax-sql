-- Per account type: sales and customers of the customers holding an account of the type (the
-- bridge reaches Customer both ways); the total holds every customer.
WITH amt AS (SELECT CustomerKey, Quantity * "Net Price" AS a FROM Sales),
t AS (SELECT DISTINCT "Account Type" AS typ FROM Account),
tc AS (SELECT DISTINCT a."Account Type" AS typ, ac.CustomerKey FROM AccountCustomer ac JOIN Account a ON a.AccountKey = ac.AccountKey)
SELECT t.typ, false,
  (SELECT sum(a) FROM amt WHERE CustomerKey IN (SELECT CustomerKey FROM tc WHERE tc.typ = t.typ)),
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM amt WHERE CustomerKey IN (SELECT CustomerKey FROM tc WHERE tc.typ = t.typ)),
  (SELECT count(*) FROM Account WHERE "Account Type" = t.typ)
FROM t
UNION ALL
SELECT NULL, true, (SELECT sum(a) FROM amt), (SELECT count(DISTINCT CustomerKey) FROM amt), (SELECT count(*) FROM Account)
ORDER BY 2, 1
