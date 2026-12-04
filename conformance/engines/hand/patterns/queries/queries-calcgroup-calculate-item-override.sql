-- The Time Intelligence items on Sales Amount in 2024: Current, PY (2023, the same period a year
-- back), YoY, YoY % (YoY over PY) and YTD / MAT (the whole of 2024). A CALCULATE filter on the
-- item's name replaces the row's item, the ordinal's filter with it: PY on every row.
WITH ti(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)),
y AS (SELECT sum(s.Quantity * s."Net Price") FILTER (WHERE d.Year = 2024) AS cur,
             sum(s.Quantity * s."Net Price") FILTER (WHERE d.Year = 2023) AS py
      FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"),
v AS (SELECT ti.*, y.*,
  CASE WHEN cur IS NOT NULL AND py IS NOT NULL THEN cur - py END AS yoy FROM ti, y)
SELECT name, ord,
  CASE name WHEN 'Current' THEN cur WHEN 'PY' THEN py WHEN 'YoY' THEN yoy
    WHEN 'YoY %' THEN yoy / nullif(py, 0) ELSE cur END,
  py,
  py,
  name
FROM v
ORDER BY ord
