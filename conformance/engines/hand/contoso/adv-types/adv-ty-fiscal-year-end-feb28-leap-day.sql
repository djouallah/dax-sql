-- fiscal year ending 2/28: the year holding the day ends on the first 28 February on or after it
-- and starts the day after the one before; start / end are the date table's first / last days in it
WITH x AS (SELECT DATE '2024-02-29' AS dt),
e AS (SELECT dt, CASE WHEN make_date(year(dt), 2, 28) >= dt THEN make_date(year(dt), 2, 28) ELSE make_date(year(dt) + 1, 2, 28) END AS ye FROM x),
y AS (SELECT dt, ye, CAST(make_date(year(ye) - 1, 2, 28) + 1 AS DATE) AS ys FROM e)
SELECT (SELECT max("Date") FROM "Date", y WHERE CAST("Date" AS DATE) BETWEEN ys AND ye),
  (SELECT min("Date") FROM "Date", y WHERE CAST("Date" AS DATE) BETWEEN ys AND ye),
  (SELECT count(*) FROM "Date", y WHERE CAST("Date" AS DATE) BETWEEN ys AND dt)
