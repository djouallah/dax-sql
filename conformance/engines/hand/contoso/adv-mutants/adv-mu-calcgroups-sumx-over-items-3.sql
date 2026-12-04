-- Items Current, YTD, PY; s: each intersected with YTD (only YTD keeps an item); r: YTD each time.
WITH cur AS (SELECT sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2024),
ytd AS (SELECT sum(s.Amount) AS v FROM Sales s WHERE s.OrderDate BETWEEN DATE '2024-01-01' AND (SELECT max(Date) FROM "Date" WHERE Year = 2024))
SELECT cur.v + ytd.v + cur.v, ytd.v * 3 FROM cur, ytd
