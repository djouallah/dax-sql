-- Time Intelligence = MAT, Years 2023 and 2024, by Year Month: sales and customers over the year ending on the
-- month's last date.
WITH m AS (SELECT "Year Month" AS ym, max("Date") AS hi FROM "Date" WHERE Year IN (2023, 2024) GROUP BY 1),
w AS (SELECT ym, hi, (hi - INTERVAL 1 YEAR)::DATE + 1 AS lo FROM m),
g AS (SELECT ym,
  (SELECT sum(Quantity * "Net Price") FROM Sales WHERE "Order Date" BETWEEN lo AND hi) AS amt,
  (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" BETWEEN lo AND hi) AS c
  FROM w)
SELECT ym, amt, c FROM g WHERE amt IS NOT NULL OR c IS NOT NULL ORDER BY ym
