-- Up to 2024-03-03: the best customer's sales over the product count; the largest sale.
WITH f AS (SELECT * FROM Sales WHERE OrderDate IN (SELECT "Date" FROM "Date" WHERE "Date" BETWEEN DATE '1999-01-01' AND DATE '2024-03-03'))
SELECT (SELECT max(v) FROM (SELECT sum(f.Amount) AS v FROM f JOIN Customer cu ON cu.CustomerKey = f.CustomerKey GROUP BY cu.Customer))
         / nullif((SELECT count(*) FROM Product), 0),
       (SELECT max(Amount) FROM Sales)
