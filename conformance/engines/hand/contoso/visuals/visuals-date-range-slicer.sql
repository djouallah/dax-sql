-- Dates 2023-06-01 .. before 2024-03-01, Year > Month with subtotals; YTD runs from Jan 1 of the
-- latest selected date's year to it (DATESYTD replaces the date filter).
WITH sel AS (SELECT * FROM "Date" WHERE Date >= DATE '2023-06-01' AND Date < DATE '2024-03-01'),
     g AS (SELECT Year, Month, grouping(Year) = 1 AS gt, grouping(Month) = 1 AS dm1, max(Date) AS mx
           FROM sel GROUP BY ROLLUP (Year, Month)),
     a AS (SELECT sel.Year, sel.Month, grouping(sel.Year) = 1 AS gt, grouping(sel.Month) = 1 AS dm1, sum(s.Amount) AS sa
           FROM Sales s JOIN sel ON sel.Date = s.OrderDate GROUP BY ROLLUP (sel.Year, sel.Month)),
     r AS (SELECT g.Year, g.Month, g.gt, g.dm1, a.sa,
             (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate BETWEEN make_date(year(g.mx), 1, 1) AND g.mx) AS ytd
           FROM g LEFT JOIN a ON a.Year IS NOT DISTINCT FROM g.Year AND a.Month IS NOT DISTINCT FROM g.Month AND a.gt = g.gt AND a.dm1 = g.dm1)
SELECT * FROM r WHERE sa IS NOT NULL OR ytd IS NOT NULL
ORDER BY gt DESC, Year, dm1 DESC, Month
