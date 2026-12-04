WITH s AS (SELECT cu.Country, sa.Quantity * sa."Net Price" AS amt FROM Sales sa JOIN Customer cu ON cu.CustomerKey = sa.CustomerKey
           WHERE cu.Country IN ('France', 'Germany', 'Australia')),
c AS (SELECT DISTINCT Country FROM Customer WHERE Country IN ('France', 'Germany', 'Australia'))
SELECT c.Country, (SELECT sum(amt) FROM s WHERE s.Country = c.Country), (SELECT sum(amt) FROM s)
FROM c
