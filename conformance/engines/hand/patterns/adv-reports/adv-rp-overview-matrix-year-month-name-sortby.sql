-- Years 2023 and 2024: Year > Month Name (with Month) rows, year subtotals and a grand total; sales,
-- sales over the row's dates moved back a month (DATEADD) and over the quarters before the row's
-- quarters (PARALLELPERIOD -1 QUARTER), the time intelligence ignoring the Year filter.
WITH s AS (
  SELECT s."Order Date"::DATE AS d, s.Quantity * s."Net Price" AS amt FROM Sales s
), dd AS (
  SELECT "Date"::DATE AS d, "Year" AS y, "Month Name" AS mn, "Month" AS mo FROM "Date" WHERE "Year" IN (2023, 2024)
), rws AS (
  SELECT y, mn, mo, FALSE AS rt, FALSE AS st, MIN(d) AS lo, MAX(d) AS hi FROM dd GROUP BY y, mn, mo
  UNION ALL SELECT y, NULL, NULL, FALSE, TRUE, MIN(d), MAX(d) FROM dd GROUP BY y
  UNION ALL SELECT NULL, NULL, NULL, TRUE, TRUE, MIN(d), MAX(d) FROM dd
), core AS (
  SELECT r.y, r.mn, r.mo, r.rt, r.st,
    (SELECT SUM(amt) FROM s WHERE s.d BETWEEN r.lo AND r.hi) AS cur,
    (SELECT SUM(amt) FROM s WHERE s.d BETWEEN (r.lo - INTERVAL 1 MONTH)::DATE AND last_day((r.hi - INTERVAL 1 MONTH)::DATE)) AS pm,
    (SELECT SUM(amt) FROM s WHERE s.d BETWEEN (date_trunc('quarter', r.lo) - INTERVAL 3 MONTH)::DATE AND (date_trunc('quarter', r.hi) - INTERVAL 1 DAY)::DATE) AS pq
  FROM rws r
)
SELECT y, mn, mo, rt, st, cur, pm, pq FROM core
WHERE cur IS NOT NULL OR pm IS NOT NULL OR pq IS NOT NULL
ORDER BY rt DESC, y, st DESC, mo, mn
