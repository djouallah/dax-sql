-- (Year, Month): Sales Amount and YTD (Jan 1 of the year to the month's last date); rows with either.
WITH m AS (SELECT Year, Month, max(Date) AS mx FROM "Date" GROUP BY Year, Month),
     r AS (SELECT Year, Month,
             (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = m.Year AND d.Month = m.Month) AS sa,
             (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate BETWEEN make_date(year(mx), 1, 1) AND mx) AS ytd
           FROM m)
SELECT * FROM r WHERE sa IS NOT NULL OR ytd IS NOT NULL
ORDER BY Year, Month
