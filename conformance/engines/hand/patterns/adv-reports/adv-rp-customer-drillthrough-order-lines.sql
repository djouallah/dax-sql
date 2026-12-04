-- Drill-through to Customer 005's order lines: Order Number, Date, Product grouped together, with a total row.
WITH f AS (SELECT s."Order Number" AS o, s."Order Date" AS d, p.Product AS p, s.Quantity AS q,
                  s.Quantity * s."Net Price" AS amt, s.Quantity * s."Unit Cost" AS cost
           FROM Sales s JOIN Customer c USING (CustomerKey) JOIN Product p USING (ProductKey)
           WHERE c.Customer = 'Customer 005')
SELECT o, d, p, grouping(o) = 1 AS t, sum(amt), sum(q), sum(amt) - sum(cost)
FROM f GROUP BY GROUPING SETS ((o, d, p), ())
ORDER BY t DESC, o, d, p
