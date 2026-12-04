-- All sales; last year's sales (all dates shifted back a year, those in the Date table) over the
-- returns; the year-to-date sales at the Date table's last date (no product name in scope).
WITH lastd AS (SELECT max(Date) AS d FROM "Date"),
     py AS (SELECT DISTINCT (d.Date - INTERVAL 1 YEAR)::DATE AS Date FROM "Date" d
            WHERE (d.Date - INTERVAL 1 YEAR)::DATE IN (SELECT Date FROM "Date"))
SELECT (SELECT sum(Amount) FROM Sales),
       (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT Date FROM py))
         / NULLIF((SELECT sum(ReturnQty) FROM Returns), 0),
       (SELECT sum(s.Amount) FROM Sales s, lastd
         WHERE s.OrderDate <= lastd.d AND year(s.OrderDate) = year(lastd.d)
           AND s.OrderDate IN (SELECT Date FROM "Date"))
