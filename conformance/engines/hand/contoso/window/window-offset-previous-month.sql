-- Per (Year, Month) of the calendar (the blank row first, its own sales none matched), the sales and the previous one's; rows with either.
WITH ym AS (SELECT DISTINCT Year, Month FROM "Date" UNION SELECT NULL, NULL),
s AS (SELECT ym.Year, ym.Month,
        (SELECT sum(Amount) FROM Sales x LEFT JOIN "Date" d ON d.Date = x.OrderDate
         WHERE (d.Year = ym.Year AND d.Month = ym.Month) OR (ym.Year IS NULL AND d.Date IS NULL)) AS s
      FROM ym),
l AS (SELECT *, lag(s) OVER (ORDER BY Year ASC NULLS FIRST, Month ASC NULLS FIRST) AS prev FROM s)
SELECT Year, Month, s, prev FROM l WHERE s IS NOT NULL OR prev IS NOT NULL
