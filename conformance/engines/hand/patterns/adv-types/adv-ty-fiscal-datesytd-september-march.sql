-- Year to date by month of 2023 with a September and a March year end: from the day after the
-- last year end to the month's last date (the date table is marked: the Year filter goes).
WITH m AS (SELECT "Year Month" AS ym, max("Date") AS e FROM "Date" WHERE Year = 2023 GROUP BY ALL),
b AS (SELECT ym, e,
        CASE WHEN month(e) > 9 THEN make_date(year(e), 10, 1) ELSE make_date(year(e) - 1, 10, 1) END AS sep0,
        CASE WHEN month(e) > 3 THEN make_date(year(e), 4, 1) ELSE make_date(year(e) - 1, 4, 1) END AS mar0
      FROM m),
r AS (SELECT ym,
        (SELECT sum(Quantity * "Net Price") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d."Date" BETWEEN b.sep0 AND b.e) AS sep,
        (SELECT sum(Quantity * "Net Price") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d."Date" BETWEEN b.mar0 AND b.e) AS mar
      FROM b)
SELECT * FROM r WHERE sep IS NOT NULL OR mar IS NOT NULL ORDER BY ym
