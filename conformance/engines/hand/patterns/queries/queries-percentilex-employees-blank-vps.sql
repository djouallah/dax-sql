-- By year (and Date's blank row): sales, employees, sellers, the smallest employee's sales, and
-- percentiles over VALUES(Employee[Employee]) (its keys and Employee's blank row), an employee
-- selling nothing being blank: counted in N, sorted first, as 0 in an interpolation with a value,
-- blank when the percentile falls on blanks only.
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
e AS (SELECT Employee, EmployeeKey FROM Employee UNION ALL SELECT NULL, NULL),
v AS (
  SELECT y.Year, e.Employee,
    (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
     WHERE d.Year = y.Year AND s.EmployeeKey = e.EmployeeKey) AS amt
  FROM y, e),
r AS (SELECT Year, amt, row_number() OVER (PARTITION BY Year ORDER BY coalesce(amt, 0), amt NULLS FIRST) AS rn,
  count(*) OVER (PARTITION BY Year) AS n FROM v),
-- position h (1-based, fractional): the value at floor(h), plus the fraction of the step to the next
pos AS (
  SELECT DISTINCT Year, kind, k, n, CASE kind WHEN 'inc' THEN k * (n - 1) + 1 ELSE k * (n + 1) END AS h
  FROM r, (SELECT 'inc' AS kind, unnest([0, 0.1, 0.5]) AS k UNION ALL SELECT 'exc', unnest([0.0625, 0.125, 0.2]))),
pv AS (
  SELECT p.Year, p.kind, p.k,
    CASE WHEN p.h >= 1 AND p.h <= p.n THEN
      CASE WHEN lo.amt IS NULL AND (p.h = floor(p.h) OR hi.amt IS NULL) THEN NULL
      ELSE coalesce(lo.amt, 0) + (p.h - floor(p.h)) * (coalesce(hi.amt, lo.amt, 0) - coalesce(lo.amt, 0)) END END AS p
  FROM pos p LEFT JOIN r lo ON lo.Year IS NOT DISTINCT FROM p.Year AND lo.rn = floor(p.h)
  LEFT JOIN r hi ON hi.Year IS NOT DISTINCT FROM p.Year AND hi.rn = floor(p.h) + 1),
s AS (SELECT d.Year, sum(s.Quantity * s."Net Price") AS amt, count(DISTINCT s.EmployeeKey) AS sellers
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY 1)
SELECT y.Year, s.amt, (SELECT count(*) FROM Employee), s.sellers, (SELECT min(amt) FROM v WHERE v.Year IS NOT DISTINCT FROM y.Year),
  (SELECT p FROM pv WHERE pv.Year IS NOT DISTINCT FROM y.Year AND kind = 'inc' AND k = 0),
  (SELECT p FROM pv WHERE pv.Year IS NOT DISTINCT FROM y.Year AND kind = 'inc' AND k = 0.1),
  (SELECT p FROM pv WHERE pv.Year IS NOT DISTINCT FROM y.Year AND kind = 'inc' AND k = 0.5),
  (SELECT p FROM pv WHERE pv.Year IS NOT DISTINCT FROM y.Year AND kind = 'exc' AND k = 0.0625),
  (SELECT p FROM pv WHERE pv.Year IS NOT DISTINCT FROM y.Year AND kind = 'exc' AND k = 0.125),
  (SELECT p FROM pv WHERE pv.Year IS NOT DISTINCT FROM y.Year AND kind = 'exc' AND k = 0.2)
FROM y LEFT JOIN s ON s.Year IS NOT DISTINCT FROM y.Year ORDER BY y.Year NULLS FIRST
