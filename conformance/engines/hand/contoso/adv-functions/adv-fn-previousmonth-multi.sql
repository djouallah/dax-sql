-- the month (quarter) before the first date of the selection
WITH f AS (SELECT min(CAST("Date" AS DATE)) AS d FROM "Date" WHERE CAST("Date" AS DATE) BETWEEN DATE '2024-03-15' AND DATE '2024-05-10')
SELECT
  (SELECT nullif(count(*), 0) FROM "Date", f WHERE date_trunc('month', CAST("Date" AS DATE)) = date_trunc('month', d) - INTERVAL 1 MONTH),
  (SELECT CAST(min("Date") AS TIMESTAMP) FROM "Date", f WHERE date_trunc('month', CAST("Date" AS DATE)) = date_trunc('month', d) - INTERVAL 1 MONTH),
  (SELECT nullif(count(*), 0) FROM "Date", f WHERE date_trunc('quarter', CAST("Date" AS DATE)) = date_trunc('quarter', d) - INTERVAL 3 MONTH)
