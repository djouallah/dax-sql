-- France role: the sales of French customers only.
-- per month of 2024: sales; over the days of the previous month (none before the Date table),
-- the best day's sales and the days with sales (the Date table is marked: the day's filter replaces
-- the month's)
WITH s AS (SELECT s."Order Date" AS d, SUM(s.Quantity * s."Net Price") AS amt FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey WHERE k.Country = 'France' GROUP BY ALL),
m AS (SELECT "Year Month" AS ym, min(Date) AS lo FROM "Date" WHERE Year = 2024 GROUP BY ALL),
r AS (
  SELECT ym,
    (SELECT SUM(amt) FROM s JOIN "Date" x ON x.Date = s.d WHERE x."Year Month" = m.ym) AS amt,
    (SELECT max(amt) FROM s JOIN "Date" x ON x.Date = s.d WHERE x.Date BETWEEN last_day(m.lo - INTERVAL 2 MONTH) + 1 AND last_day(m.lo - INTERVAL 1 MONTH)) AS best,
    (SELECT NULLIF(count(*), 0) FROM s JOIN "Date" x ON x.Date = s.d WHERE x.Date BETWEEN last_day(m.lo - INTERVAL 2 MONTH) + 1 AND last_day(m.lo - INTERVAL 1 MONTH)) AS days
  FROM m
)
SELECT * FROM r WHERE amt IS NOT NULL OR best IS NOT NULL OR days IS NOT NULL ORDER BY ym
