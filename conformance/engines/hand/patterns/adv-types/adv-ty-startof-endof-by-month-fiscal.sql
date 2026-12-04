-- By month of 2022: its first date, the end of the last date's quarter, and the June fiscal year's
-- first and last dates, each the first or last of the date table's dates in that span.
WITH m AS (SELECT "Year Month" AS ym, min("Date") AS a, max("Date") AS e FROM "Date" WHERE Year = 2022 GROUP BY ALL),
b AS (SELECT *, CASE WHEN month(e) > 6 THEN make_date(year(e), 7, 1) ELSE make_date(year(e) - 1, 7, 1) END AS y0 FROM m)
SELECT ym, a,
       (SELECT max("Date") FROM "Date" WHERE "Date" BETWEEN date_trunc('quarter', e)::DATE AND last_day((date_trunc('quarter', e) + INTERVAL 2 MONTH)::DATE)),
       (SELECT min("Date") FROM "Date" WHERE "Date" BETWEEN y0 AND (y0 + INTERVAL 1 YEAR - INTERVAL 1 DAY)::DATE),
       (SELECT max("Date") FROM "Date" WHERE "Date" BETWEEN y0 AND (y0 + INTERVAL 1 YEAR - INTERVAL 1 DAY)::DATE)
FROM b ORDER BY ym
