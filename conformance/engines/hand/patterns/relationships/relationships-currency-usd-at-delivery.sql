-- By year and currency: each (date, currency)'s sales at that date's latest rate, summed; once by
-- order date and once by delivery date (USERELATIONSHIP), converting at the delivery date's rate.
WITH rate AS (
  SELECT d."Date", c.CurrencyCode,
         (SELECT AVG(e.Rate) FROM ExchangeRate e WHERE e.CurrencyCode = c.CurrencyCode AND e."Date" = (
            SELECT MAX(e2."Date") FROM ExchangeRate e2 JOIN "Date" dd ON dd."Date" = e2."Date"
            WHERE e2.CurrencyCode = c.CurrencyCode AND e2."Date" <= d."Date")) AS r
  FROM "Date" d CROSS JOIN Currency c),
     by_order AS (
  SELECT s."Order Date" AS dt, s.CurrencyCode, SUM(s.Quantity * s."Net Price") AS amt FROM Sales s GROUP BY ALL),
     by_delivery AS (
  SELECT s."Delivery Date" AS dt, s.CurrencyCode, SUM(s.Quantity * s."Net Price") AS amt FROM Sales s GROUP BY ALL),
     o AS (
  SELECT d."Year", b.CurrencyCode, SUM(b.amt * r.r) AS v
  FROM by_order b JOIN "Date" d ON d."Date" = b.dt JOIN rate r ON r."Date" = b.dt AND r.CurrencyCode = b.CurrencyCode
  GROUP BY ALL),
     dl AS (
  SELECT d."Year", b.CurrencyCode, SUM(b.amt * r.r) AS v
  FROM by_delivery b JOIN "Date" d ON d."Date" = b.dt JOIN rate r ON r."Date" = b.dt AND r.CurrencyCode = b.CurrencyCode
  GROUP BY ALL),
     k AS (SELECT "Year", CurrencyCode FROM o UNION SELECT "Year", CurrencyCode FROM dl)
SELECT k."Year", k.CurrencyCode, o.v, dl.v
FROM k LEFT JOIN o USING ("Year", CurrencyCode) LEFT JOIN dl USING ("Year", CurrencyCode)
WHERE o.v IS NOT NULL OR dl.v IS NOT NULL
ORDER BY 1, 2
