-- Each 2023 month's last date d: orders placed on or before d and delivered after it; orders placed in the month.
WITH m AS (SELECT YearMonth, max(Date) AS e FROM "Date" WHERE Year = 2023 GROUP BY ALL),
r AS (SELECT YearMonth,
        (SELECT NULLIF(count(DISTINCT "Order Number"), 0) FROM Sales WHERE "Order Date" <= m.e AND "Delivery Date" > m.e) AS t,
        (SELECT NULLIF(count(DISTINCT "Order Number"), 0) FROM Sales JOIN "Date" d ON d.Date = "Order Date" WHERE d.YearMonth = m.YearMonth) AS o
      FROM m)
SELECT * FROM r WHERE COALESCE(t, o) IS NOT NULL
ORDER BY YearMonth
