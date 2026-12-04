-- PREVIOUS*: the date table's dates of the grain before the first visible date's; NEXT*: of the grain after the
-- last visible date's; COUNTROWS of none (past the table) is blank
WITH d AS (SELECT CAST("Date" AS DATE) AS d FROM "Date"),
spec(k, from_date, n, g) AS (VALUES ('pm', DATE '2024-03-31', -1, 'month'), ('nm', DATE '2024-01-31', 1, 'month'),
    ('pq', DATE '2024-05-15', -1, 'quarter'), ('nq', DATE '2024-11-30', 1, 'quarter'), ('pd', DATE '2023-01-01', -1, 'day'),
    ('ny', DATE '2023-02-28', 1, 'year')),
g AS (
  SELECT g, d, CASE g WHEN 'month' THEN year(d) * 12 + month(d) WHEN 'quarter' THEN year(d) * 4 + quarter(d)
                      WHEN 'year' THEN year(d) ELSE d - DATE '1899-12-30' END AS i
  FROM d CROSS JOIN (SELECT DISTINCT g FROM spec)),
b AS (SELECT s.k, s.n, s.g, g.i FROM spec s JOIN g ON g.g = s.g AND g.d = s.from_date),
r AS (SELECT b.k, nullif(count(g.d), 0) AS n FROM b LEFT JOIN g ON g.g = b.g AND g.i = b.i + b.n GROUP BY b.k)
SELECT (SELECT n FROM r WHERE k = 'pm'), (SELECT n FROM r WHERE k = 'nm'), (SELECT n FROM r WHERE k = 'pq'),
       (SELECT n FROM r WHERE k = 'nq'), (SELECT n FROM r WHERE k = 'pd'), (SELECT n FROM r WHERE k = 'ny')
