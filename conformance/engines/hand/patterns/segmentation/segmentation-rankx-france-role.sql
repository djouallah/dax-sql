-- Role France: only French customers and their sales. RANKX ranks the sales rounded to cents, so
-- float noise in the sums moves no rank. Rank (SKIP, DESC) = 1 + the number of French customers'
-- entries above the row's value; a customer with no sales has a blank entry (0) and no row.
WITH fc AS (SELECT Customer, CustomerKey FROM Customer WHERE Country = 'France'),
e AS (SELECT fc.Customer, sum(s.Quantity * s."Net Price") AS amt
      FROM fc JOIN Sales AS s ON s.CustomerKey = fc.CustomerKey GROUP BY ALL),
t AS (SELECT fc.Customer, coalesce(round(e.amt, 2), 0) AS entry FROM fc LEFT JOIN e ON e.Customer = fc.Customer)
SELECT e.Customer, e.amt, 1 + (SELECT count(*) FROM t WHERE t.entry > round(e.amt, 2)) AS rk
FROM e ORDER BY rk, e.Customer
