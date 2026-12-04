-- Lines by delivery year, with the Current, PY and YoY items: PY is the previous year's delivered
-- lines (blank when its dates are not in the Date table), YoY the difference when both exist.
WITH yrs AS (SELECT DISTINCT "Year" FROM "Date"),
s AS (SELECT d."Year", COUNT(*) AS n FROM "Sales" s JOIN "Date" d ON d."Date" = s."Delivery Date" GROUP BY d."Year"),
y AS (
  SELECT k."Year", c.n AS cur, CASE WHEN EXISTS (SELECT 1 FROM yrs WHERE "Year" = k."Year" - 1) THEN p.n END AS py
  FROM yrs k LEFT JOIN s c ON c."Year" = k."Year" LEFT JOIN s p ON p."Year" = k."Year" - 1),
ti(name) AS (VALUES ('Current'), ('PY'), ('YoY')),
v AS (
  SELECT y."Year", ti.name,
    CASE ti.name WHEN 'Current' THEN y.cur WHEN 'PY' THEN y.py ELSE y.cur - y.py END AS lines
  FROM y CROSS JOIN ti)
SELECT * FROM v WHERE lines IS NOT NULL ORDER BY "Year", name
