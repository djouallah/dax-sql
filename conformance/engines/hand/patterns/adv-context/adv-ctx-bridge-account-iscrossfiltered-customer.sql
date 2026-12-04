-- Account Type = Joint filters AccountCustomer, which filters Customer (both ways) and so Sales;
-- Product is on the one side of Sales: not reached.
WITH c AS (SELECT DISTINCT ac.CustomerKey FROM AccountCustomer ac JOIN Account a ON a.AccountKey = ac.AccountKey WHERE a."Account Type" = 'Joint')
SELECT true, true, false,
  (SELECT count(*) FROM Customer WHERE CustomerKey IN (SELECT CustomerKey FROM c)),
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM Sales WHERE CustomerKey IN (SELECT CustomerKey FROM c))
