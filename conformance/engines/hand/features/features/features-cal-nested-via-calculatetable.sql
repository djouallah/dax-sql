WITH m AS (SELECT "Month", LAG("Month") OVER (ORDER BY "Month") AS prev FROM (SELECT DISTINCT "Month" FROM "Date")),
d AS (SELECT "Date", LAG("Date") OVER (ORDER BY "Date") AS prev_date, "Month" FROM "Date"),
pm AS (SELECT * FROM d WHERE "Month" = (SELECT prev FROM m WHERE "Month" = 202501))
SELECT (SELECT string_agg(strftime(prev_date, '%Y-%m-%d'), ',') FROM pm WHERE "Date" = (SELECT MIN("Date") FROM pm)) AS v
