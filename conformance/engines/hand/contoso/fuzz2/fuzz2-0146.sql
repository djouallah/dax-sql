-- Per (month, price), blank rows included: m0 Bob's red sales over the month before the first date
-- of the month (the Date table's), rounded; m1 the red sales at the price in the month.
WITH months AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL),
     prices AS (SELECT DISTINCT Price FROM Product UNION SELECT NULL),
     pm AS (SELECT m.Month, d.Date FROM months m JOIN "Date" d
              ON date_trunc('month', d.Date) = date_trunc('month', (SELECT min(x.Date) FROM "Date" x WHERE x.Month = m.Month)) - INTERVAL 1 MONTH),
     v AS (SELECT m.Month, p.Price,
             round((SELECT sum(s.Amount) FROM Sales s JOIN Product x USING (ProductKey) JOIN Customer c USING (CustomerKey)
                    WHERE x.Price IS NOT DISTINCT FROM p.Price AND x.Color = 'Red' AND c.Customer = 'Bob'
                      AND s.OrderDate IN (SELECT Date FROM pm WHERE pm.Month IS NOT DISTINCT FROM m.Month)), 2) AS m0,
             (SELECT sum(s.Amount) FROM Sales s JOIN Product x USING (ProductKey) JOIN "Date" d ON d.Date = s.OrderDate
               WHERE x.Price IS NOT DISTINCT FROM p.Price AND x.Color = 'Red' AND d.Month IS NOT DISTINCT FROM m.Month) AS m1
           FROM months m, prices p)
SELECT * FROM v WHERE m0 IS NOT NULL OR m1 IS NOT NULL
