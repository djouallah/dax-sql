-- Per day (7 to 10 June 2024) and currency: the rate of the currency's last rate date on or before
-- the day (LASTNONBLANK over the dates up to it), and the day's own average rate.
WITH d AS (SELECT "Date", "Day Name" FROM "Date"
           WHERE "Date" IN (DATE '2024-06-07', DATE '2024-06-08', DATE '2024-06-09', DATE '2024-06-10')),
r AS (SELECT d."Date", d."Day Name", c.CurrencyCode,
  (SELECT avg(e.Rate) FROM ExchangeRate e WHERE e.CurrencyCode = c.CurrencyCode AND e."Date" =
     (SELECT max(x."Date") FROM ExchangeRate x JOIN "Date" dd ON dd."Date" = x."Date"
      WHERE x.CurrencyCode = c.CurrencyCode AND x."Date" <= d."Date")) AS rate,
  (SELECT avg(e.Rate) FROM ExchangeRate e WHERE e.CurrencyCode = c.CurrencyCode AND e."Date" = d."Date") AS raw
  FROM d CROSS JOIN Currency c)
SELECT * FROM r WHERE rate IS NOT NULL OR raw IS NOT NULL ORDER BY "Date", CurrencyCode
