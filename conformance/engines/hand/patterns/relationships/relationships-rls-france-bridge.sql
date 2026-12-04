-- Role France: French customers, their sales and their bridge rows; Account is not filtered.
-- By account type and the total: accounts, French holders, French customers holding one, their sales.
WITH cu AS (SELECT * FROM Customer WHERE Country = 'France'),
ac AS (SELECT ac.*, a."Account Type" AS t FROM AccountCustomer ac JOIN cu USING (CustomerKey) LEFT JOIN Account a USING (AccountKey)),
s AS (SELECT CustomerKey, Quantity * "Net Price" AS a FROM Sales JOIN cu USING (CustomerKey)),
t AS (SELECT DISTINCT "Account Type" AS t, false AS tot FROM Account UNION ALL SELECT NULL, true),
r AS (SELECT t.t, t.tot,
        (SELECT NULLIF(count(*), 0) FROM Account a WHERE t.tot OR a."Account Type" = t.t) AS accounts,
        (SELECT NULLIF(count(*), 0) FROM ac WHERE t.tot OR ac.t = t.t) AS holders,
        CASE WHEN t.tot THEN (SELECT count(*) FROM cu)
             ELSE (SELECT NULLIF(count(*), 0) FROM cu WHERE CustomerKey IN (SELECT CustomerKey FROM ac WHERE ac.t = t.t)) END AS customers,
        CASE WHEN t.tot THEN (SELECT sum(a) FROM s)
             ELSE (SELECT sum(a) FROM s WHERE CustomerKey IN (SELECT CustomerKey FROM ac WHERE ac.t = t.t)) END AS sales
      FROM t)
SELECT * FROM r WHERE COALESCE(accounts, holders, customers, sales) IS NOT NULL
