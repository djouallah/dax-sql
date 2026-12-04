-- YTD item: dates from January 1 to the month's last date; delivered by delivery date, ordered by order date.
WITH m AS (SELECT YearMonth, max(Date) AS e, make_date(min(Year)::INT, 1, 1) AS b FROM "Date" WHERE Year = 2024 GROUP BY ALL),
r AS (SELECT YearMonth,
        (SELECT sum(Quantity * "Net Price") FROM Sales WHERE "Delivery Date" BETWEEN m.b AND m.e) AS d,
        (SELECT sum(Quantity * "Net Price") FROM Sales WHERE "Order Date" BETWEEN m.b AND m.e) AS o
      FROM m)
SELECT * FROM r WHERE COALESCE(d, o) IS NOT NULL
ORDER BY YearMonth
