-- TOTALYTD / DATESYTD of the ISO week calendar by Week of Year (both week years in each group): the
-- dates of the week year of the context's last date, up to that date.
WITH d AS (SELECT "Date", "Week of Year", "Week Year" FROM "Date" UNION ALL SELECT NULL, NULL, NULL),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
g AS (SELECT "Week of Year", max("Date") AS last_d, sum(amt) AS s FROM d LEFT JOIN a USING ("Date") GROUP BY ALL),
ytd AS (SELECT l."Date" AS anchor, p."Date" FROM d l JOIN d p ON p."Week Year" = l."Week Year" AND p."Date" <= l."Date"),
r AS (
  SELECT g."Week of Year", g.s,
    (SELECT sum(amt) FROM ytd JOIN a USING ("Date") WHERE ytd.anchor = g.last_d) AS ytd_s,
    (SELECT nullif(count(*), 0) FROM ytd WHERE ytd.anchor = g.last_d) AS days
  FROM g)
SELECT * FROM r WHERE COALESCE(s, ytd_s, days) IS NOT NULL ORDER BY "Week of Year" NULLS FIRST
