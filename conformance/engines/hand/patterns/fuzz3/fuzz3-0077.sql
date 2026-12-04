-- Neither Employee nor Product filters Budget or Customer: one value for every (Title, Product)
-- pair, the blank rows of both included. DATESINPERIOD(2023-11-23, -3, MONTH) = 2023-08-24 ..
-- 2023-11-23; [Budget Allocated by Day] = each month's budget * its selected days / its days.
WITH t AS (SELECT DISTINCT Title FROM Employee UNION ALL SELECT NULL),
     p AS (SELECT DISTINCT Product FROM Product UNION ALL SELECT NULL),
     sel AS (SELECT * FROM "Date" WHERE "Date" > DATE '2023-11-23' - INTERVAL 3 MONTH AND "Date" <= DATE '2023-11-23'),
     ym AS (SELECT YearMonth, count(*) AS days_sel,
              (SELECT count(*) FROM "Date" d WHERE d.YearMonth = sel.YearMonth) AS days_in,
              (SELECT sum(Budget) FROM Budget b WHERE b.YearMonth = sel.YearMonth) AS budget
            FROM sel GROUP BY ALL),
     v AS (SELECT sum(budget * days_sel / days_in) AS v FROM ym)
SELECT t.Title, p.Product, coalesce(v.v, 0) * 2 + (SELECT count(*) FROM Customer) FROM t, p, v
