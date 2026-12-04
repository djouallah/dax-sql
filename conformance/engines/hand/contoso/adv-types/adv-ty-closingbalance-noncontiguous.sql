-- Two days selected. CLOSINGBALANCEMONTH / QUARTER / YEAR (year ending 31 March) evaluate MAX(Date)
-- at the last date of the date table in the month / quarter / fiscal year of the last selected day;
-- OPENINGBALANCEMONTH at the day before the first day of the month of the first selected day.
WITH sel AS (SELECT "Date"::DATE AS d FROM "Date" WHERE "Date"::DATE IN (DATE '2024-02-10', DATE '2024-04-10')),
b AS (SELECT min(d) AS lo, max(d) AS hi FROM sel),
f AS (SELECT *, CASE WHEN month(hi) > 3 THEN make_date(year(hi), 4, 1) ELSE make_date(year(hi) - 1, 4, 1) END AS fy0 FROM b)
SELECT (SELECT max("Date") FROM "Date" WHERE date_trunc('month', "Date") = date_trunc('month', hi)),
       (SELECT max("Date") FROM "Date" WHERE date_trunc('quarter', "Date") = date_trunc('quarter', hi)),
       (SELECT max("Date") FROM "Date" WHERE "Date"::DATE >= fy0 AND "Date"::DATE < fy0 + INTERVAL 1 YEAR),
       (SELECT max("Date") FROM "Date" WHERE "Date"::DATE = date_trunc('month', lo)::DATE - 1)
FROM f
