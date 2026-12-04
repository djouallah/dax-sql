-- Rate of a date and currency: the rate on the last date on or before it with a row for that currency.
WITH dc AS (SELECT d.Date AS dt, d."Day Name" AS dn, c.CurrencyCode AS cc FROM "Date" d CROSS JOIN Currency c
            WHERE d.Date BETWEEN DATE '2024-03-01' AND DATE '2024-03-07'),
ld AS (SELECT dc.*, e.Date AS ld FROM dc ASOF LEFT JOIN ExchangeRate e ON e.CurrencyCode = dc.cc AND dc.dt >= e.Date),
r AS (SELECT dt, dn, cc,
        (SELECT avg(Rate) FROM ExchangeRate e WHERE e.CurrencyCode = ld.cc AND e.Date = ld.ld) AS rate,
        (SELECT NULLIF(count(*), 0) FROM ExchangeRate e WHERE e.CurrencyCode = ld.cc AND e.Date = ld.dt) AS n
      FROM ld)
SELECT dt, dn, cc, rate, n FROM r WHERE rate IS NOT NULL OR n IS NOT NULL
ORDER BY dt, cc
