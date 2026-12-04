-- 2024 by 'Date'[Month]: sales; weekend sales; the YTD item (January 1 to the month's last date).
-- Under KEEPFILTERS(Weekend), a year-to-date (the YTD item, Sales YTD, DATESYTD inside) runs to the
-- month's last weekend date, and its filter on 'Date'[Date] (the date table's key) removes the
-- other filters on 'Date', the weekend's among them: every day from January 1 to that date
WITH d AS (SELECT * FROM "Date" WHERE Year = 2024),
f AS (
  SELECT s."Order Date" AS dt, s.Quantity * s."Unit Price" AS amt FROM Sales AS s
),
g AS (
  SELECT Month, min("Date") AS first_, max("Date") AS last_, max("Date") FILTER (WHERE Weekend) AS last_we
  FROM d GROUP BY Month
),
y0 AS (SELECT min("Date") AS jan1 FROM d),
m AS (
  SELECT g.Month,
    (SELECT SUM(amt) FROM f WHERE f.dt BETWEEN g.first_ AND g.last_) AS sales,
    (SELECT SUM(amt) FROM f JOIN d ON d."Date" = f.dt WHERE f.dt BETWEEN g.first_ AND g.last_ AND d.Weekend) AS we,
    (SELECT SUM(amt) FROM f, y0 WHERE f.dt BETWEEN y0.jan1 AND g.last_) AS ytd,
    (SELECT SUM(amt) FROM f, y0 WHERE f.dt BETWEEN y0.jan1 AND g.last_we) AS ytd_we
  FROM g
)
SELECT Month, sales, we, ytd, ytd_we, ytd_we, ytd_we FROM m
WHERE sales IS NOT NULL OR we IS NOT NULL OR ytd IS NOT NULL OR ytd_we IS NOT NULL
ORDER BY Month
