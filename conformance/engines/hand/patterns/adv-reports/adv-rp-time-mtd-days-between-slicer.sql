-- 2024-03-01 to 2024-03-15, per date (with its day name and weekday) and a total: sales, sales from
-- the month's start to the row's last date, and the same dates a month back.
WITH dd AS (SELECT "Date" AS dt, "Day Name" AS dn, Weekday AS wd FROM "Date" WHERE "Date" >= DATE '2024-03-01' AND "Date" < DATE '2024-03-16'),
s AS (SELECT "Order Date"::DATE AS d, Quantity * "Net Price" AS amt FROM Sales),
rws AS (
  SELECT dt, dn, wd, FALSE AS rt, dt::DATE AS lo, dt::DATE AS hi FROM dd
  UNION ALL SELECT NULL, NULL, NULL, TRUE, MIN(dt)::DATE, MAX(dt)::DATE FROM dd
), core AS (
  SELECT r.dt, r.dn, r.wd, r.rt,
    (SELECT SUM(amt) FROM s WHERE s.d BETWEEN r.lo AND r.hi) AS amt,
    (SELECT SUM(amt) FROM s WHERE s.d BETWEEN date_trunc('month', r.hi)::DATE AND r.hi) AS mtd,
    (SELECT SUM(amt) FROM s WHERE s.d BETWEEN (date_trunc('month', r.hi) - INTERVAL 1 MONTH)::DATE
       AND CASE WHEN r.hi = last_day(r.hi) THEN last_day((r.hi - INTERVAL 1 MONTH)::DATE) ELSE (r.hi - INTERVAL 1 MONTH)::DATE END) AS pmtd
  FROM rws r
)
SELECT dt, dn, wd, rt, amt, mtd, pmtd FROM core
WHERE amt IS NOT NULL OR mtd IS NOT NULL OR pmtd IS NOT NULL ORDER BY rt DESC, dt, wd, dn
