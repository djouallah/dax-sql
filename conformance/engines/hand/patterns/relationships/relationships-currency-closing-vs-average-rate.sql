-- 2024 months for EUR and AUD: the rate of the last day on or before the month's end that has a
-- rate (Date is a date table: the date filter replaces the month's), and the average over the
-- month's days of each day's latest rate.
WITH days AS (SELECT "Date", YearMonth FROM "Date" WHERE "Year" = 2024),
     cur AS (SELECT CurrencyCode FROM Currency WHERE CurrencyCode IN ('EUR', 'AUD')),
     day_rate AS (
  SELECT d."Date", d.YearMonth, c.CurrencyCode,
         (SELECT AVG(e.Rate) FROM ExchangeRate e WHERE e.CurrencyCode = c.CurrencyCode AND e."Date" = (
            SELECT MAX(e2."Date") FROM ExchangeRate e2 JOIN "Date" dd ON dd."Date" = e2."Date"
            WHERE e2.CurrencyCode = c.CurrencyCode AND e2."Date" <= d."Date")) AS r
  FROM days d CROSS JOIN cur c),
     g AS (
  SELECT YearMonth, CurrencyCode, arg_max(r, "Date") AS closing, AVG(r) AS avg_r
  FROM day_rate GROUP BY ALL)
SELECT * FROM g WHERE closing IS NOT NULL OR avg_r IS NOT NULL
ORDER BY YearMonth, CurrencyCode
