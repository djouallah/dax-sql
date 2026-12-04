-- Scale item by quarter (Date's blank row too): the year-to-date sales at the quarter's last date, doubled or plus one (blank + 1 = 1).
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
y AS (SELECT q.Quarter, (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate BETWEEN date_trunc('year', l.last) AND l.last) AS ytd
      FROM q, LATERAL (SELECT max("Date") AS last FROM "Date" d WHERE d.Quarter = q.Quarter) l),
r AS (SELECT 'x2' AS Scale, Quarter, ytd * 2 AS m0 FROM y UNION ALL SELECT 'plus1', Quarter, coalesce(ytd, 0) + 1 FROM y)
SELECT * FROM r WHERE m0 IS NOT NULL
