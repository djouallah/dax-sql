-- a blank date is day 0 (1899-12-30) in comparisons and subtraction (date - date: a date, from day
-- 0); DATEDIFF of a blank is blank
WITH s AS (
  SELECT "Order Date" AS od, "Ship Date" AS sd, coalesce("Ship Date", DATE '1899-12-30') AS sd0 FROM Sales
)
SELECT
  (SELECT NULLIF(count(*), 0) FROM s WHERE sd IS NULL),
  (SELECT NULLIF(count(*), 0) FROM s WHERE sd0 < od),
  (SELECT min(date_diff('day', od, sd)) FROM s),
  (SELECT CAST(DATE '1899-12-30' + CAST(min(date_diff('day', od, sd0)) AS INTEGER) AS TIMESTAMP) FROM s),
  (SELECT avg(date_diff('day', od, sd)) FROM s WHERE sd IS NOT NULL)
