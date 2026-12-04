-- years of the Date table and its blank row (the one side of relationships), ordered blank first
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
o AS (SELECT Year, row_number() OVER (ORDER BY Year NULLS FIRST) AS i, count(*) OVER () AS n FROM y),
s AS (SELECT d.Year, sum(s.Amount) AS amt FROM Sales s LEFT JOIN "Date" d ON s.OrderDate = d."Date" GROUP BY d.Year),
v AS (SELECT o.*, s.amt FROM o LEFT JOIN s ON s.Year IS NOT DISTINCT FROM o.Year)
SELECT a.Year,
  (SELECT amt FROM v WHERE v.i = a.i - 1),
  (SELECT amt FROM v WHERE v.i = a.i + 2),
  (SELECT amt FROM v WHERE v.i = v.n),
  (SELECT amt FROM v WHERE v.i = 5)
FROM v a ORDER BY a.Year NULLS FIRST
