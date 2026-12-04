-- RANKX ASC: one more than the values below; the blank row's blank is below every name and number
WITH v AS (SELECT DISTINCT "Day Name" AS n FROM (SELECT "Day Name" FROM "Date" UNION ALL SELECT NULL)),
o AS (SELECT v.n, (SELECT MIN(d."Day of Week") FROM "Date" d WHERE d."Day Name" = v.n) AS k FROM v)
SELECT o.n,
  1 + (SELECT COUNT(*) FROM o q WHERE COALESCE(q.n, '') < COALESCE(o.n, '')),
  1 + (SELECT COUNT(*) FROM o q WHERE COALESCE(q.k, 0) < COALESCE(o.k, 0))
FROM o ORDER BY o.n NULLS FIRST
