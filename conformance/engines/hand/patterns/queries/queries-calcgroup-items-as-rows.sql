-- The Time Intelligence items in 2024 on Sales Amount and Margin %: Current, PY (2023), YoY (both
-- present), YoY % (YoY over PY), YTD and MAT (the whole of 2024: the table ends on 2024-12-31).
WITH ti(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)),
y AS (SELECT sum(s.Quantity * s."Net Price") FILTER (WHERE d.Year = 2024) AS cur,
             sum(s.Quantity * s."Net Price") FILTER (WHERE d.Year = 2023) AS py,
             sum(s.Quantity * s."Unit Cost") FILTER (WHERE d.Year = 2024) AS ccur,
             sum(s.Quantity * s."Unit Cost") FILTER (WHERE d.Year = 2023) AS cpy
      FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"),
r AS (SELECT cur, py, (coalesce(cur, 0) - coalesce(ccur, 0)) / nullif(cur, 0) AS rcur,
             (coalesce(py, 0) - coalesce(cpy, 0)) / nullif(py, 0) AS rpy FROM y),
v AS (SELECT ti.*, r.*,
  CASE WHEN cur IS NOT NULL AND py IS NOT NULL THEN cur - py END AS yoy,
  CASE WHEN rcur IS NOT NULL AND rpy IS NOT NULL THEN rcur - rpy END AS ryoy FROM ti, r)
SELECT name, ord,
  CASE name WHEN 'PY' THEN py WHEN 'YoY' THEN yoy WHEN 'YoY %' THEN yoy / nullif(py, 0) ELSE cur END AS a,
  CASE name WHEN 'PY' THEN rpy WHEN 'YoY' THEN ryoy WHEN 'YoY %' THEN ryoy / nullif(rpy, 0) ELSE rcur END AS b
FROM v
WHERE a IS NOT NULL OR b IS NOT NULL
ORDER BY ord
