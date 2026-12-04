-- Role France: only French customers' sales. Per (month, currency): DATESYTD of the month's dates
-- (every year) runs from January 1 of the last one's year to it; kept to Thursdays; Sales Rolling
-- 30D at the last of them: the 30 days to it, every weekday (a Date[Date] filter on the marked Date
-- table clears Day Name). Blank cells dropped.
WITH s AS (SELECT s."Order Date" AS od, cu.Currency, s.Quantity * s."Net Price" AS a FROM Sales s
           JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN Currency cu ON cu.CurrencyCode = s.CurrencyCode
           WHERE c.Country = 'France'),
mo AS (SELECT Month, max(Date) AS mx FROM "Date" GROUP BY Month),
th AS (SELECT mo.Month, max(d.Date) AS d FROM mo JOIN "Date" d ON d.Date >= make_date(year(mo.mx), 1, 1) AND d.Date <= mo.mx
       AND d."Day Name" = 'Thursday' GROUP BY mo.Month),
cur AS (SELECT DISTINCT Currency FROM Currency),
r AS (SELECT th.Month, cur.Currency,
        (SELECT sum(a) FROM s WHERE s.Currency = cur.Currency AND s.od > th.d - INTERVAL 30 DAY AND s.od <= th.d
           AND s.od IN (SELECT Date FROM "Date")) AS m0
      FROM th CROSS JOIN cur)
SELECT Month, Currency, m0 FROM r WHERE m0 IS NOT NULL
