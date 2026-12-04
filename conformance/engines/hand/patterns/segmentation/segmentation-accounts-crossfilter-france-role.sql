-- Role France (Customer, and through it AccountCustomer and Sales; Account is not on a filtered side):
-- per band, the French customers whose all-time sales fall in it, the accounts they hold (bridge made
-- two-way), all accounts again with only the role on Customer (no filter in the context to carry), and all accounts.
WITH cs AS (SELECT c.CustomerKey, sum(s.Quantity * s."Net Price") AS s
            FROM Customer c JOIN Sales s ON s.CustomerKey = c.CustomerKey WHERE c.Country = 'France' GROUP BY ALL),
band AS (SELECT cs.*, (SELECT max(g.Segment) FROM Segments g WHERE cs.s >= g."Min Sales" AND cs.s < g."Max Sales") AS seg FROM cs),
fr AS (SELECT ac.* FROM AccountCustomer ac JOIN Customer c ON c.CustomerKey = ac.CustomerKey WHERE c.Country = 'France')
SELECT g.Segment,
       (SELECT nullif(count(*), 0) FROM band b WHERE b.seg = g.Segment),
       (SELECT nullif(count(*), 0) FROM Account a WHERE a.AccountKey IN
          (SELECT fr.AccountKey FROM fr JOIN band b ON b.CustomerKey = fr.CustomerKey WHERE b.seg = g.Segment)),
       (SELECT nullif(count(*), 0) FROM Account),
       (SELECT nullif(count(*), 0) FROM Account)
FROM Segments g ORDER BY g.Segment
