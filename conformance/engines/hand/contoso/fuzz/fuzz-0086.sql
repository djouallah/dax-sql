-- Per quarter of months 7, 5, 2: the orders over 100 in those months.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" WHERE Month IN (7, 5, 2)),
     r AS (SELECT q.Quarter,
             (SELECT NULLIF(count(*), 0) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
               WHERE d.Month IN (7, 5, 2) AND d.Quarter = q.Quarter AND s.Amount > 100) AS m0
           FROM q)
SELECT * FROM r WHERE m0 IS NOT NULL
