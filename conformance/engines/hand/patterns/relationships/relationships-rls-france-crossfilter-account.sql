-- Role France: the bridge holds French customers' rows only, but row-level security is no filter of
-- the context: CROSSFILTER BOTH carries only the account type's filter, so Account keeps all its rows.
WITH cu AS (SELECT * FROM Customer WHERE Country = 'France'),
ac AS (SELECT ac.*, a."Account Type" AS t FROM AccountCustomer ac JOIN cu USING (CustomerKey) LEFT JOIN Account a USING (AccountKey)),
t AS (SELECT DISTINCT "Account Type" AS t, false AS tot FROM Account UNION ALL SELECT NULL, true),
r AS (SELECT t.t, t.tot,
        (SELECT NULLIF(count(*), 0) FROM Account a WHERE t.tot OR a."Account Type" = t.t) AS accounts,
        (SELECT NULLIF(count(*), 0) FROM Account a WHERE t.tot OR a."Account Type" = t.t) AS held,
        (SELECT NULLIF(count(*), 0) FROM ac WHERE t.tot OR ac.t = t.t) AS holders,
        (SELECT NULLIF(count(*), 0) FROM Account a WHERE t.tot OR a."Account Type" = t.t) AS reached
      FROM t)
SELECT * FROM r WHERE COALESCE(accounts, held, holders, reached) IS NOT NULL
