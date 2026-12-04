-- Per month (both years): the year-to-date sales at the month's last date; top 4 with ties.
WITH m AS (SELECT DISTINCT Month FROM "Date"),
r AS (SELECT m.Month,
  (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate BETWEEN make_date(year(x.ld), 1, 1) AND x.ld) AS m0
  FROM m, LATERAL (SELECT max("Date") AS ld FROM "Date" d WHERE d.Month = m.Month) x)
SELECT Month, m0 FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 DESC) <= 4
