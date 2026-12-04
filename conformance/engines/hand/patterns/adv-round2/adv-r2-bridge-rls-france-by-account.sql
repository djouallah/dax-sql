-- Role France: Customer to France, which reaches Sales and the bridge (not Account). By account:
-- sales of its French holders, its bridge rows left, its French holders, and the account itself
-- (the role is no filter of the context: the bridge passes on the account filter alone).
WITH c AS (SELECT * FROM Customer WHERE Country = 'France'),
ac AS (SELECT * FROM AccountCustomer WHERE CustomerKey IN (SELECT CustomerKey FROM c)),
r AS (SELECT a.Account, a."Account Type",
  (SELECT sum(Quantity * "Net Price") FROM Sales WHERE CustomerKey IN (SELECT CustomerKey FROM ac WHERE ac.AccountKey = a.AccountKey)) AS s,
  (SELECT NULLIF(count(*), 0) FROM ac WHERE ac.AccountKey = a.AccountKey) AS br,
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM ac WHERE ac.AccountKey = a.AccountKey) AS cu,
  (SELECT count(*) FROM Account x WHERE x.AccountKey = a.AccountKey) AS h
  FROM Account a)
SELECT * FROM r WHERE s IS NOT NULL OR br IS NOT NULL OR cu IS NOT NULL OR h IS NOT NULL ORDER BY Account
