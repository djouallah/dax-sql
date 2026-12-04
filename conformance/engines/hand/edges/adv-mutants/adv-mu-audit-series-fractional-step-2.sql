-- the days from 2024-02-27 to 2024-03-02 (the leap day in), and the sales lines ordered on them
WITH d AS (SELECT CAST(x AS DATE) AS d FROM generate_series(DATE '2024-02-27', DATE '2024-03-02', INTERVAL 1 DAY) t(x))
SELECT (SELECT COUNT(*) FROM d),
  (SELECT NULLIF(COUNT(*), 0) FROM Sales s JOIN "Date" dd ON dd."Date" = s."Order Date" WHERE dd."Date" IN (SELECT d FROM d))
