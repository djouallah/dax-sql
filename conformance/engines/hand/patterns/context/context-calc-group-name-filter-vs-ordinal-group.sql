-- The calculation group's items (name, ordinal) from the model. In 2024: Current, PY (2023), YoY,
-- YoY % (YoY over PY), YTD and MAT (both the whole of 2024). The item applied is the one the name
-- column's filter selects: naming PY applies PY on every row, though the row's ordinal filter stays
-- (the rows the table shows under it: PY's row only).
WITH ti(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)),
y AS (SELECT d.Year AS y, sum(sa.Quantity * sa."Net Price") AS a FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date" GROUP BY d.Year),
v AS (SELECT (SELECT a FROM y WHERE y = 2024) AS cur, (SELECT a FROM y WHERE y = 2023) AS py)
SELECT ti.name, ti.ord,
  CASE ti.name WHEN 'Current' THEN cur WHEN 'PY' THEN py WHEN 'YoY' THEN cur - py
    WHEN 'YoY %' THEN (cur - py) / nullif(py, 0) ELSE cur END,
  py,
  py,
  CASE WHEN ti.name = 'PY' THEN 1 END
FROM ti, v
ORDER BY ti.ord
