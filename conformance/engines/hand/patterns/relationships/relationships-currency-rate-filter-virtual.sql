-- By year: a filter on ExchangeRate does not reach Sales; TREATAS of the currencies with a rate
-- above 1 in that year does.
WITH f AS (
  SELECT d."Year", s.CurrencyCode, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
     cur AS (
  SELECT DISTINCT d."Year", e.CurrencyCode FROM ExchangeRate e JOIN "Date" d ON d."Date" = e."Date" WHERE e.Rate > 1)
SELECT f."Year", SUM(amt), SUM(amt),
       SUM(amt) FILTER (WHERE EXISTS (SELECT 1 FROM cur WHERE cur."Year" = f."Year" AND cur.CurrencyCode = f.CurrencyCode))
FROM f GROUP BY f."Year" ORDER BY f."Year"
