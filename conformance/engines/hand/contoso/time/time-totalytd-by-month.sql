-- Each month of 2024: its sales, and sales from January 1 through its last day.
WITH k AS (SELECT Month, min(CAST("Date" AS DATE)) AS b, max(CAST("Date" AS DATE)) AS e FROM "Date" WHERE Year = 2024 GROUP BY Month),
sd AS (SELECT s.Amount, CAST(d."Date" AS DATE) AS od FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate),
g AS (SELECT k.Month,
        (SELECT sum(Amount) FROM sd WHERE od BETWEEN k.b AND k.e) AS s,
        (SELECT sum(Amount) FROM sd WHERE od BETWEEN make_date(year(k.e), 1, 1) AND k.e) AS ytd
      FROM k)
SELECT * FROM g WHERE s IS NOT NULL OR ytd IS NOT NULL
