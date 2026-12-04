-- Top 10 customers by 2023 sales (ties broken by name), each with its rank (SKIP) and cumulative sales among
-- the ten, and a total row.
WITH cs AS (SELECT c.Customer, sum(s.Quantity * s."Net Price") AS v FROM Sales s JOIN Customer c USING (CustomerKey)
            JOIN "Date" d ON d."Date" = s."Order Date" WHERE d.Year = 2023 GROUP BY c.Customer),
top AS (SELECT * FROM cs ORDER BY v DESC, Customer LIMIT 10),
r AS (SELECT Customer, false AS t, v, rank() OVER (ORDER BY v DESC) AS rk,
             (SELECT sum(t2.v) FROM top t2 WHERE t2.v >= top.v) AS cum FROM top
      UNION ALL SELECT NULL, true, (SELECT sum(v) FROM top), NULL, NULL)
SELECT Customer, t, v, rk, cum FROM r ORDER BY t DESC, v DESC, Customer
