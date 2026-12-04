-- Sales USD: each sale's amount times its currency's rate on the order date, or the last rate
-- before it (ExchangeRate has no weekend rows); the Date key filter clears the year filter.
WITH dc AS (SELECT d.Date AS dt, c.CurrencyCode AS cc FROM "Date" d CROSS JOIN Currency c),
ld AS (SELECT dc.dt, dc.cc, e.Date AS ld FROM dc ASOF JOIN ExchangeRate e ON e.CurrencyCode = dc.cc AND dc.dt >= e.Date),
rate AS (SELECT ld.dt, ld.cc, avg(e.Rate) AS r FROM ld JOIN ExchangeRate e ON e.CurrencyCode = ld.cc AND e.Date = ld.ld GROUP BY ALL),
s AS (SELECT c.Country, d.Year, s."Order Date" AS dt, s.CurrencyCode AS cc, sum(s.Quantity * s."Net Price") AS a
      FROM Sales s LEFT JOIN Customer c USING (CustomerKey) LEFT JOIN "Date" d ON d.Date = s."Order Date"
      GROUP BY ALL)
SELECT Country, Year, sum(a), sum(a * r)
FROM s LEFT JOIN rate ON rate.dt = s.dt AND rate.cc = s.cc
GROUP BY ALL
ORDER BY Country NULLS FIRST, Year NULLS FIRST
