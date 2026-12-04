-- Every title x quarter (each with its blank row).
-- New customers by lineage (customers whose first order, for the title, falls in the quarter) never
-- pass 1000 (fewer customers than that), so the customers reached by the title's sales in the quarter;
-- over the title's margin from 2022-07-10 to 2022-10-09 (DATESINPERIOD 3 months back from
-- 2022-10-09, the quarter's filter replaced); over the length of the first 4 characters of the
-- brands (Product's blank row first) joined by '|'.
WITH t AS (SELECT Title FROM Employee UNION SELECT NULL),
     q AS (SELECT Quarter FROM "Date" UNION SELECT NULL),
     s AS (SELECT e.Title, d.Quarter, s.* FROM Sales s JOIN Employee e USING (EmployeeKey) JOIN "Date" d ON d."Date" = s."Order Date"),
     firsts AS (SELECT Title, CustomerKey, min("Order Date") AS fd FROM s GROUP BY ALL),
     newlin AS (SELECT f.Title, d.Quarter, count(*) AS n FROM firsts f JOIN "Date" d ON d."Date" = f.fd GROUP BY ALL),
     cust AS (SELECT Title, Quarter, count(DISTINCT CustomerKey) AS n FROM s GROUP BY ALL),
     mg AS (SELECT Title, sum(Quantity * "Net Price") - sum(Quantity * "Unit Cost") AS v FROM s
            WHERE "Order Date" > DATE '2022-10-09' - INTERVAL 3 MONTH AND "Order Date" <= DATE '2022-10-09' GROUP BY 1),
     br AS (SELECT length(left(upper(string_agg(coalesce(Brand, ''), '|' ORDER BY Brand NULLS FIRST)), 4)) AS n
            FROM (SELECT Brand FROM Product UNION SELECT NULL))
SELECT t.Title, q.Quarter,
  CASE WHEN coalesce(newlin.n, 0) > 1000 THEN NULL  -- [Visual Running Sales]: never reached
       ELSE cust.n END / nullif(mg.v, 0) / nullif(abs(br.n), 0)
FROM t CROSS JOIN q CROSS JOIN br
LEFT JOIN newlin ON newlin.Title IS NOT DISTINCT FROM t.Title AND newlin.Quarter IS NOT DISTINCT FROM q.Quarter
LEFT JOIN cust ON cust.Title IS NOT DISTINCT FROM t.Title AND cust.Quarter IS NOT DISTINCT FROM q.Quarter
LEFT JOIN mg ON mg.Title IS NOT DISTINCT FROM t.Title
