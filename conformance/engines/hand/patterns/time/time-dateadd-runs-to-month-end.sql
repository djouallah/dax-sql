-- DATEADD of a run of dates: each date moves by the interval (to the moved month's last day when
-- that month is shorter); a month's last date with the day before it also in the run moves to the
-- rest of the moved month as well. Days counted, first and last, within the Date table.
WITH cases(ord, name, lo, hi, months) AS (VALUES
  (1, 'Apr 29-30 2024 -1 MONTH', DATE '2024-04-29', DATE '2024-04-30', -1),
  (2, 'Apr 15-30 2024 -1 MONTH', DATE '2024-04-15', DATE '2024-04-30', -1),
  (3, 'Feb 28-29 2024 +1 MONTH', DATE '2024-02-28', DATE '2024-02-29', 1),
  (4, 'Feb 27-28 2023 +1 YEAR', DATE '2023-02-27', DATE '2023-02-28', 12),
  (5, 'Feb 28 2023 +1 YEAR', DATE '2023-02-28', DATE '2023-02-28', 12)),
src AS (SELECT c.ord, d."Date" FROM cases c JOIN "Date" d ON d."Date" BETWEEN c.lo AND c.hi),
mv AS (
  SELECT s.ord, s."Date" AS d, CAST(s."Date" + to_months(c.months) AS DATE) AS m,
         s."Date" = last_day(s."Date") AND EXISTS (SELECT 1 FROM src p WHERE p.ord = s.ord AND p."Date" = s."Date" - 1) AS run_end
  FROM src s JOIN cases c USING (ord)),
moved AS (
  SELECT DISTINCT mv.ord, t."Date" FROM mv JOIN "Date" t
    ON t."Date" = mv.m OR (mv.run_end AND t."Date" > mv.m AND t."Date" <= last_day(mv.m))),
agg AS (SELECT ord, COUNT(*) AS n, MIN("Date") AS f, MAX("Date") AS l FROM moved GROUP BY ord)
SELECT c.name, a.n, a.f, a.l FROM cases c LEFT JOIN agg a USING (ord) ORDER BY c.ord
