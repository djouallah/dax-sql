-- The Time Intelligence items (name, ordinal) by year. A CALCULATE filter on the name, the
-- column sorted by Ordinal, also removes the row's Ordinal filter: the forced item applies on
-- every row. At year grain YTD and MAT cover the whole year; PY is the previous year's sales
-- (blank when its dates are not in the Date table).
WITH ti(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)),
yrs AS (SELECT DISTINCT "Year" FROM "Date"),
s AS (SELECT d."Year", SUM(s."Quantity" * s."Net Price") AS amt FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY d."Year"),
y AS (
  SELECT k."Year", c.amt AS cur, CASE WHEN EXISTS (SELECT 1 FROM yrs WHERE "Year" = k."Year" - 1) THEN p.amt END AS py
  FROM yrs k LEFT JOIN s c ON c."Year" = k."Year" LEFT JOIN s p ON p."Year" = k."Year" - 1),
v AS (
  SELECT ti.name, ti.ord, y."Year", y.cur, y.py,
    CASE ti.name WHEN 'Current' THEN y.cur WHEN 'PY' THEN y.py
      WHEN 'YoY' THEN y.cur - y.py
      WHEN 'YoY %' THEN (y.cur - y.py) / NULLIF(y.py, 0)
      ELSE y.cur END AS sales,
    y.py AS forced_py,
    y.cur AS forced_ytd
  FROM ti CROSS JOIN y)
SELECT name, ord, "Year", sales, forced_py, forced_ytd FROM v
WHERE sales IS NOT NULL OR forced_py IS NOT NULL OR forced_ytd IS NOT NULL
ORDER BY ord, "Year"
