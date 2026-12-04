-- fiscal year ends "6/15" and "2/29": the year-end text is read as a date of the current year;
-- "2/29" is no day of a common year, so it reads as month/year: 1 February
WITH ends(i, txt, dt) AS (VALUES (1, '6/15', DATE '2024-06-20'), (2, '6/15', DATE '2023-06-10'), (3, '2/29', DATE '2024-03-01'), (4, '2/29', DATE '2023-03-01')),
p AS (SELECT i, dt, coalesce(try_strptime(txt || '/' || year(current_date), '%m/%d/%Y'), strptime(txt, '%m/%y')) AS ts FROM ends),
md AS (SELECT i, dt, month(ts) AS m, day(ts) AS d FROM p),
e AS (SELECT i, dt, m, d, CASE WHEN make_date(year(dt), m, d) >= dt THEN make_date(year(dt), m, d) ELSE make_date(year(dt) + 1, m, d) END AS ye FROM md),
y AS (SELECT i, ye, CAST(make_date(year(ye) - 1, m, d) + 1 AS DATE) AS ys FROM e),
r AS (SELECT i, min(t."Date") AS soy, max(t."Date") AS eoy FROM y JOIN "Date" t ON CAST(t."Date" AS DATE) BETWEEN ys AND ye GROUP BY i),
l AS (SELECT list(soy ORDER BY i) AS s, list(eoy ORDER BY i) AS e FROM r)
SELECT s[1], e[2], s[3], s[4] FROM l
