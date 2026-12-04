-- Role France: the French customers' sales. By year and currency: the sales, and the sum over
-- dates of the day's sales times the currency's rate on the last date on or before it with one.
WITH dc AS (SELECT sa."Order Date" AS dt, sa.CurrencyCode, sum(sa.Quantity * sa."Net Price") AS amt
            FROM Sales sa JOIN Customer c USING (CustomerKey) WHERE c.Country = 'France' GROUP BY ALL),
dcr AS (SELECT dc.*, (SELECT avg(Rate) FROM ExchangeRate e WHERE e.CurrencyCode = dc.CurrencyCode
                       AND e."Date" = (SELECT max("Date") FROM ExchangeRate x WHERE x.CurrencyCode = dc.CurrencyCode AND x."Date" <= dc.dt)) AS rate
        FROM dc)
SELECT d.Year, CurrencyCode, sum(amt), sum(amt * rate) FROM dcr JOIN "Date" d ON d."Date" = dcr.dt GROUP BY ALL ORDER BY 1, 2
