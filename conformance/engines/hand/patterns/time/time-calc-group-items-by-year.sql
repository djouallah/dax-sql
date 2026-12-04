-- Every Time Intelligence item on Sales Amount by year. At year grain YTD and MAT cover the whole
-- year; PY is the previous year's sales (blank when its dates are not in the Date table).
WITH ti(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)),
yrs AS (SELECT DISTINCT "Year" FROM "Date"),
s AS (SELECT d."Year", SUM(s."Quantity" * s."Net Price") AS amt FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY d."Year"),
y AS (
  SELECT k."Year", c.amt AS cur, CASE WHEN EXISTS (SELECT 1 FROM yrs WHERE "Year" = k."Year" - 1) THEN p.amt END AS py
  FROM yrs k LEFT JOIN s c ON c."Year" = k."Year" LEFT JOIN s p ON p."Year" = k."Year" - 1),
v AS (
  SELECT y."Year", ti.name,
    CASE ti.name WHEN 'Current' THEN y.cur WHEN 'PY' THEN y.py
      WHEN 'YoY' THEN y.cur - y.py
      WHEN 'YoY %' THEN (y.cur - y.py) / NULLIF(y.py, 0)
      ELSE y.cur END AS sales
  FROM ti CROSS JOIN y)
SELECT * FROM v WHERE sales IS NOT NULL
