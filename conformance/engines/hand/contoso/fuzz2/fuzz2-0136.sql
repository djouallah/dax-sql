-- Per (quarter in 1, 3; customer with the blank row): the smallest quantity sold; rows with none dropped.
WITH qs AS (SELECT DISTINCT Quarter FROM "Date" WHERE Quarter IN (1, -1, 3)),
     cs AS (SELECT CustomerKey, Customer FROM Customer UNION ALL SELECT NULL, NULL),
     v AS (SELECT q.Quarter, c.Customer,
             (SELECT min(s.Qty) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate
               WHERE d.Quarter = q.Quarter AND s.CustomerKey IS NOT DISTINCT FROM c.CustomerKey) AS m0
           FROM qs q, cs c)
SELECT * FROM v WHERE m0 IS NOT NULL
