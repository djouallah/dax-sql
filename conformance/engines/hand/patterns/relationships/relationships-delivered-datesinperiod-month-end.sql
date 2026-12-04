-- Each month's last date e; DATESINPERIOD back n months: the dates after e moved back n months, up to e
-- (a month's last day moves to the last day of the month n months back).
WITH m0 AS (SELECT YearMonth, max(Date) AS e FROM "Date" WHERE YearMonth IN (202311, 202312, 202401, 202402, 202403) GROUP BY ALL),
m AS (SELECT *, CASE WHEN e = last_day(e) THEN last_day(e - INTERVAL 3 MONTH) ELSE e - INTERVAL 3 MONTH END AS b3,
  CASE WHEN e = last_day(e) THEN last_day(e - INTERVAL 12 MONTH) ELSE e - INTERVAL 12 MONTH END AS b12 FROM m0),
s AS (SELECT "Delivery Date" AS dd, Quantity * "Net Price" AS a FROM Sales),
r AS (SELECT YearMonth,
        (SELECT sum(a) FROM s JOIN "Date" d ON d.Date = s.dd WHERE d.YearMonth = m.YearMonth) AS dlv,
        (SELECT sum(a) FROM s WHERE dd > m.b3 AND dd <= m.e) AS d3,
        (SELECT sum(a) FROM s WHERE dd > m.b3 AND dd <= m.e) AS dq,
        (SELECT sum(a) FROM s WHERE dd > m.b12 AND dd <= m.e) AS dy,
        (SELECT NULLIF(count(*), 0) FROM "Date" d WHERE d.Date > m.b3 AND d.Date <= m.e) AS days
      FROM m)
SELECT * FROM r WHERE COALESCE(dlv, d3, dq, dy, days) IS NOT NULL
ORDER BY YearMonth
