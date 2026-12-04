-- DATEADD -1 MONTH of Feb 29 and Apr 30 2024: each date moves to the same day of the previous
-- month (its last day when shorter); a month's last date reaches the rest of the moved month only
-- when the day before it is also in the filter, which neither is here.
WITH src AS (SELECT "Date" FROM "Date" WHERE "Date" IN (DATE '2024-02-29', DATE '2024-04-30')),
mv AS (
  SELECT CAST(s."Date" - INTERVAL 1 MONTH AS DATE) AS m,
         s."Date" = last_day(s."Date") AND EXISTS (SELECT 1 FROM src p WHERE p."Date" = s."Date" - 1) AS run_end
  FROM src s),
moved AS (SELECT DISTINCT t."Date" FROM mv JOIN "Date" t ON t."Date" = mv.m OR (mv.run_end AND t."Date" > mv.m AND t."Date" <= last_day(mv.m)))
SELECT NULLIF(COUNT(*), 0), MIN("Date"), MAX("Date") FROM moved
