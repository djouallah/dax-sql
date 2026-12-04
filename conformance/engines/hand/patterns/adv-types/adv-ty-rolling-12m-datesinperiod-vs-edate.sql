-- By month of 2024: sales of the twelve months up to the month's last date, both ways from the
-- dates after EDATE(last, -12) to the last date.
WITH m AS (SELECT "Year Month" AS ym, max("Date") AS e FROM "Date" WHERE Year = 2024 GROUP BY ALL),
amt AS (SELECT "Order Date" AS d, Quantity * "Net Price" AS v FROM Sales s JOIN "Date" dd ON dd."Date" = s."Order Date"),
r AS (SELECT ym, (SELECT sum(v) FROM amt WHERE d > (e - INTERVAL 12 MONTH)::DATE AND d <= e) AS dip,
                 (SELECT sum(v) FROM amt WHERE d > (e - INTERVAL 12 MONTH)::DATE AND d <= e) AS manual FROM m)
SELECT * FROM r WHERE dip IS NOT NULL OR manual IS NOT NULL ORDER BY ym
