-- STARTOF*: the first date in the table of the period (March-end year, month, quarter) of the first visible date;
-- ENDOF*: the last date in the table of the period of the last visible date
WITH v AS (SELECT CAST(min("Date") AS DATE) AS lo, CAST(max("Date") AS DATE) AS hi FROM "Date"
           WHERE CAST("Date" AS DATE) IN (DATE '2024-02-10', DATE '2024-05-20')),
d AS (SELECT CAST("Date" AS DATE) AS d FROM "Date"),
p AS (
  SELECT lo, hi,
    make_date(CAST(year(lo) - CASE WHEN month(lo) <= 3 THEN 1 ELSE 0 END AS INTEGER), 4, 1) AS fy_lo_start,
    make_date(CAST(year(hi) + CASE WHEN month(hi) <= 3 THEN 0 ELSE 1 END AS INTEGER), 3, 31) AS fy_hi_end
  FROM v)
SELECT (SELECT min(d) FROM d WHERE d BETWEEN fy_lo_start AND make_date(year(fy_lo_start) + 1, 3, 31)),
       (SELECT max(d) FROM d WHERE d BETWEEN make_date(year(fy_hi_end) - 1, 4, 1) AND fy_hi_end),
       (SELECT min(d) FROM d WHERE date_trunc('month', d) = date_trunc('month', lo)),
       (SELECT max(d) FROM d WHERE date_trunc('month', d) = date_trunc('month', hi)),
       (SELECT min(d) FROM d WHERE date_trunc('quarter', d) = date_trunc('quarter', lo)),
       (SELECT max(d) FROM d WHERE date_trunc('quarter', d) = date_trunc('quarter', hi))
FROM p
