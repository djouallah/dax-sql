-- Per month:
-- m0: HASONEVALUE(Currency) fails (no currency filter): blank.
-- m1: TREATAS keeps only Mountain Bike A, whose brand alone has a value among the brands averaged:
--     Sales USD by delivery date (the inactive relationship), in the month, years other than 2023: per
--     delivery date and currency the amount times the currency's average rate on its last rate date
--     on or before that day.
WITH s AS (SELECT s."Delivery Date" AS dd, s.CurrencyCode, d.Month, d.Year, s.Quantity * s."Net Price" AS a FROM Sales s
           JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d.Date = s."Delivery Date"
           WHERE p.Product IN ('Mountain Bike A')),
g AS (SELECT Month, dd, CurrencyCode, sum(a) AS a FROM s WHERE Year IS DISTINCT FROM 2023 GROUP BY ALL),
r AS (SELECT g.Month, g.a * (SELECT avg(x.Rate) FROM ExchangeRate x WHERE x.CurrencyCode = g.CurrencyCode
        AND x.Date = (SELECT max(y.Date) FROM ExchangeRate y WHERE y.CurrencyCode = g.CurrencyCode AND y.Date <= g.dd)) AS usd FROM g),
m1 AS (SELECT Month, sum(usd) AS v FROM r GROUP BY Month),
one AS (SELECT count(DISTINCT Currency) = 1 AS one FROM Currency)
SELECT m1.Month, CASE WHEN one.one THEN NULL END::DOUBLE, m1.v FROM m1, one WHERE m1.v IS NOT NULL
