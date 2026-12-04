-- Four picked names: each one's sales and the running total of all names up to it (the filter on
-- the name column replaces the pick).
WITH pk AS (SELECT * FROM (VALUES ('Alice'), ('Chloe'), ('Erin'), ('Dan')) t(Customer)),
sn AS (SELECT c.Customer, sum(s.Amount) AS v FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY ALL),
names AS (SELECT DISTINCT Customer FROM Customer WHERE Customer IN (SELECT Customer FROM pk)),
r AS (SELECT n.Customer, (SELECT v FROM sn WHERE sn.Customer = n.Customer) AS sales,
        (SELECT sum(v) FROM sn WHERE sn.Customer <= n.Customer) AS cum FROM names n)
SELECT * FROM r WHERE sales IS NOT NULL OR cum IS NOT NULL ORDER BY Customer
