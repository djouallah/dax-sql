-- Role France: only French customers and their sales. Power BI's sums are float sums in a fixed
-- order, and RANKX compares two different ones: the row's own value is the sum of the customer's
-- sales lines in table order, while the "Sales" column and RANKX's table entries are summed per
-- 2048-row segment of Sales, then the segments' partial sums added in order. A customer can then
-- outrank itself (its entry a hair above its own value). Rank (SKIP, DESC) = 1 + the number of
-- French customers' entries (blank: 0) above the row's value; customers with no sales dropped.
WITH s AS (SELECT rowid AS rn, CustomerKey, Quantity * "Net Price" AS v FROM Sales),
fc AS (SELECT Customer, CustomerKey FROM Customer WHERE Country = 'France'),
x AS (SELECT fc.Customer, list_reduce(list(s.v ORDER BY s.rn), lambda a, b: a + b) AS own
      FROM fc JOIN s ON s.CustomerKey = fc.CustomerKey GROUP BY ALL),
p AS (SELECT fc.Customer, s.rn // 2048 AS seg, list_reduce(list(s.v ORDER BY s.rn), lambda a, b: a + b) AS part
      FROM fc JOIN s ON s.CustomerKey = fc.CustomerKey GROUP BY ALL),
e AS (SELECT Customer, list_reduce(list(part ORDER BY seg), lambda a, b: a + b) AS amt FROM p GROUP BY ALL),
t AS (SELECT fc.Customer, coalesce(e.amt, 0) AS entry FROM fc LEFT JOIN e ON e.Customer = fc.Customer),
r AS (SELECT e.Customer, e.amt, 1 + (SELECT count(*) FROM t WHERE t.entry > x.own) AS rk
      FROM e JOIN x ON x.Customer = e.Customer)
SELECT Customer, amt, rk FROM r ORDER BY rk, Customer
