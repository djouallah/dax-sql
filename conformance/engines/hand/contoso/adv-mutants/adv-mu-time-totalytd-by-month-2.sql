-- By year and month: sales, and the sales from the fiscal year's start (July 1) through the month's last day.
WITH k AS (SELECT Year, Month, max("Date") AS e FROM "Date" GROUP BY Year, Month),
g AS (SELECT k.Year, k.Month,
        (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Year = k.Year AND d.Month = k.Month) AS s,
        (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
          WHERE d."Date" <= k.e AND d."Date" >= make_date(CASE WHEN month(k.e) >= 7 THEN year(k.e) ELSE year(k.e) - 1 END, 7, 1)) AS fytd
      FROM k)
SELECT * FROM g WHERE s IS NOT NULL OR fytd IS NOT NULL ORDER BY Year, Month
