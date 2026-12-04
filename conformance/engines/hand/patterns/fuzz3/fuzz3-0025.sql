-- Per day name (and Date's blank row): the smallest, over colors, of the average over customers of
-- their distinct YearMonths with sales on that day name and color; TOPN 2 by it DESC, day name ASC.
WITH s AS (SELECT d."Day Name" AS dn, p.Color, s.CustomerKey, d.YearMonth FROM Sales s
           JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey),
cc AS (SELECT dn, Color, CustomerKey, count(DISTINCT YearMonth) AS n FROM s GROUP BY ALL),
av AS (SELECT dn, Color, avg(n) AS a FROM cc GROUP BY ALL),
days AS (SELECT DISTINCT "Day Name" AS dn FROM "Date" UNION ALL SELECT NULL),
t AS (SELECT dd.dn, (SELECT min(a) FROM av WHERE av.dn = dd.dn) AS m0 FROM days dd)
SELECT dn, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, dn ASC NULLS FIRST) AS r FROM t) WHERE r <= 2
