-- A blank bound is the date column's edge; reversed bounds hold no dates (COUNTROWS blank).
WITH b AS (SELECT min(Date) AS lo, max(Date) AS hi FROM "Date")
SELECT (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM "Date", b WHERE Date BETWEEN b.lo AND DATE '2023-01-10'),
       (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM "Date", b WHERE Date BETWEEN DATE '2024-12-25' AND b.hi),
       (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM "Date" WHERE Date BETWEEN DATE '2024-02-01' AND DATE '2024-01-01')
