-- Each customer (the blank one too): sales of the last year to the last date.
WITH c AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
l AS (SELECT max("Date") AS last FROM "Date")
SELECT c.Customer, (SELECT sum(s.Amount) FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
                    WHERE cu.Customer = c.Customer AND s.OrderDate BETWEEN date_trunc('year', l.last) AND l.last)
FROM c, l
