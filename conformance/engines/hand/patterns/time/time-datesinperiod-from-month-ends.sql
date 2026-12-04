-- Each month's last date d, and the Date table's blank row (one side of Sales, Inventory, ...;
-- EOMONTH of blank is blank), whose DATESINPERIOD starts at the table's first date. Back n months
-- covers the dates after the start moved back n months up to the start, forward one month the
-- dates from the start to before it moved forward; a month's last date moves to the moved month's
-- last date. Within the Date table.
WITH me AS (SELECT "Date" AS d FROM "Date" WHERE "Date" = last_day("Date") UNION ALL SELECT NULL),
st AS (SELECT d, COALESCE(d, (SELECT MIN("Date") FROM "Date")) AS s FROM me),
p AS (
  SELECT d, s,
    CASE WHEN s = last_day(s) THEN last_day(s - INTERVAL 1 MONTH) ELSE s - INTERVAL 1 MONTH END AS b1,
    CASE WHEN s = last_day(s) THEN last_day(s + INTERVAL 1 MONTH) ELSE s + INTERVAL 1 MONTH END AS f1,
    CASE WHEN s = last_day(s) THEN last_day(s - INTERVAL 3 MONTH) ELSE s - INTERVAL 3 MONTH END AS b3,
    CASE WHEN s = last_day(s) THEN last_day(s - INTERVAL 1 YEAR) ELSE s - INTERVAL 1 YEAR END AS b12
  FROM st)
SELECT p.d,
  (SELECT MIN("Date") FROM "Date" WHERE "Date" > p.b1 AND "Date" <= p.s),
  (SELECT COUNT(*) FROM "Date" WHERE "Date" > p.b1 AND "Date" <= p.s),
  (SELECT MAX("Date") FROM "Date" WHERE "Date" >= p.s AND "Date" < p.f1),
  (SELECT MIN("Date") FROM "Date" WHERE "Date" > p.b3 AND "Date" <= p.s),
  (SELECT COUNT(*) FROM "Date" WHERE "Date" > p.b3 AND "Date" <= p.s),
  (SELECT MIN("Date") FROM "Date" WHERE "Date" > p.b12 AND "Date" <= p.s),
  (SELECT COUNT(*) FROM "Date" WHERE "Date" > p.b12 AND "Date" <= p.s)
FROM p ORDER BY p.d NULLS FIRST
