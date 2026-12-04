-- ALL(Customer[Country]) holds the blank row (Customer is on the one side of Sales); each row's sales
-- by context transition, ALLSELECTED restores the iterated table: every country.
WITH c AS (SELECT DISTINCT Country FROM Customer UNION ALL SELECT NULL),
s AS (SELECT cu.Country, sa.Quantity * sa."Net Price" AS amt FROM Sales sa JOIN Customer cu ON cu.CustomerKey = sa.CustomerKey)
SELECT c.Country, (SELECT sum(amt) FROM s WHERE s.Country = c.Country), (SELECT sum(amt) FROM s)
FROM c
