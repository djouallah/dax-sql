-- For each picked date and currency (the Currency blank row too): the currency's rate on the last
-- date on or before it that has one, and whether there is one.
WITH d(dt) AS (VALUES (DATE '2022-01-01'), (DATE '2022-01-02'), (DATE '2022-01-03')),
c AS (SELECT CurrencyCode FROM Currency UNION ALL SELECT NULL),
r AS (SELECT d.dt, c.CurrencyCode,
  (SELECT avg(Rate) FROM ExchangeRate e WHERE e.CurrencyCode = c.CurrencyCode
     AND e."Date" = (SELECT max("Date") FROM ExchangeRate x WHERE x.CurrencyCode = c.CurrencyCode AND x."Date" <= d.dt)) AS rate
  FROM d CROSS JOIN c)
SELECT dt, CurrencyCode, rate, rate IS NOT NULL FROM r ORDER BY dt, CurrencyCode NULLS FIRST
