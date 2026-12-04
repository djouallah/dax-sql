-- 2023 by month: sales over the dates after the month's last date less twelve months, up to it.
WITH m AS (SELECT "Year Month" AS ym, max("Date") AS last FROM "Date" WHERE Year = 2023 GROUP BY 1),
g AS (SELECT m.ym, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
                    WHERE d."Date" > (m.last - INTERVAL 12 MONTH)::DATE AND d."Date" <= m.last) AS r FROM m)
SELECT * FROM g WHERE r IS NOT NULL ORDER BY ym
