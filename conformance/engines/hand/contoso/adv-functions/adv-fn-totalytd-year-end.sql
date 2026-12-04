WITH g AS (SELECT Year, Month, max(Date)::DATE AS last FROM "Date" GROUP BY Year, Month),
b AS (SELECT Year, Month, last,
  CASE WHEN last > make_date(year(last), 6, 30) THEN make_date(year(last), 7, 1) ELSE make_date(year(last) - 1, 7, 1) END AS js,
  CASE WHEN last > make_date(year(last), 2, 28) THEN make_date(year(last), 2, 28) + 1 ELSE make_date(year(last) - 1, 2, 28) + 1 END AS fs
  FROM g),
r AS (SELECT Year, Month,
  (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Date BETWEEN js AND last) AS jun,
  (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Date BETWEEN fs AND last) AS feb,
  (SELECT min(Date) FROM "Date" WHERE Date BETWEEN fs AND last) AS first
  FROM b)
SELECT * FROM r WHERE jun IS NOT NULL OR feb IS NOT NULL OR first IS NOT NULL
ORDER BY Year, Month
