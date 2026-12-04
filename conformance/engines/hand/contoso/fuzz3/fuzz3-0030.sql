-- Each month (blank too): sales from the start of the year of the month's last date to that date; top two, month ascending on ties.
WITH m AS (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL),
r AS (SELECT m.Month, (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate BETWEEN date_trunc('year', l.last) AND l.last) AS m0
      FROM m, LATERAL (SELECT max("Date") AS last FROM "Date" d WHERE d.Month = m.Month) l)
SELECT * FROM r QUALIFY row_number() OVER (ORDER BY m0 DESC NULLS LAST, Month ASC NULLS FIRST) <= 2
