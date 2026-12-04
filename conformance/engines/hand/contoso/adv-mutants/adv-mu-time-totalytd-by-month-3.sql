-- 2024, months 1, 5 and 7, by quarter: sales, and the sales from January 1 through the quarter's last selected day.
WITH d AS (SELECT * FROM "Date" WHERE Year = 2024 AND Month IN (1, 5, 7)),
k AS (SELECT Quarter, max("Date") AS e FROM d GROUP BY Quarter),
g AS (SELECT k.Quarter,
        (SELECT sum(s.Amount) FROM Sales s JOIN d ON d."Date" = s.OrderDate WHERE d.Quarter = k.Quarter) AS s,
        (SELECT sum(s.Amount) FROM Sales s JOIN "Date" x ON x."Date" = s.OrderDate WHERE x."Date" BETWEEN make_date(year(k.e), 1, 1) AND k.e) AS ytd
      FROM k)
SELECT * FROM g WHERE s IS NOT NULL OR ytd IS NOT NULL ORDER BY Quarter
