-- DATEADD keeps only shifted dates in the date table; a shifted set of whole months covers the
-- whole shifted months (2023's year shifted to 2024 includes Feb 29).
WITH b AS (SELECT min(Date) AS lo, max(Date) AS hi FROM "Date")
SELECT (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM "Date" WHERE Date BETWEEN DATE '2023-01-01' - INTERVAL 10 DAY AND DATE '2023-01-31' - INTERVAL 10 DAY),
       (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM "Date" WHERE Date BETWEEN DATE '2024-12-01' + INTERVAL 1 MONTH AND last_day(DATE '2024-12-31' + INTERVAL 1 MONTH)),
       (SELECT sum(s.Amount) FROM Sales s, b WHERE s.OrderDate BETWEEN b.lo + INTERVAL 12 MONTH AND last_day(b.hi + INTERVAL 12 MONTH)
           AND s.OrderDate IN (SELECT Date FROM "Date"))
