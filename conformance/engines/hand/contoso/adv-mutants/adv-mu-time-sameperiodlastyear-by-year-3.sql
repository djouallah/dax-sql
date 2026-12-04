-- By customer (with Customer's blank row) in 2024: sales and sales of the same days a year back.
WITH k AS (SELECT CustomerKey, Customer FROM Customer UNION ALL SELECT NULL, NULL),
y AS (SELECT "Date" FROM "Date" WHERE Year = 2024),
py AS (SELECT DISTINCT (d."Date" - INTERVAL 1 YEAR)::DATE AS d FROM y d),
g AS (SELECT k.Customer,
        (SELECT sum(Amount) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.Customer IS NOT DISTINCT FROM k.Customer AND s.OrderDate IN (SELECT "Date" FROM y)) AS s,
        (SELECT sum(Amount) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.Customer IS NOT DISTINCT FROM k.Customer AND s.OrderDate IN (SELECT d FROM py)) AS py
      FROM (SELECT DISTINCT Customer FROM k) k)
SELECT * FROM g WHERE s IS NOT NULL OR py IS NOT NULL ORDER BY Customer NULLS FIRST
