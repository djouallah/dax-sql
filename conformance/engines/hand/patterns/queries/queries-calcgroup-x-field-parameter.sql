-- Each metric of the field parameter (Sales Amount, Margin, the quantity) under the items Current,
-- PY (2023), YoY (both present) and YoY % (YoY over PY), in 2024.
WITH m(metric, mord) AS (VALUES ('Sales', 0), ('Margin', 1), ('Quantity', 2)),
ti(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3)),
y AS (SELECT d.Year, sum(s.Quantity * s."Net Price") AS sales, sum(s.Quantity * s."Unit Cost") AS cost, sum(s.Quantity) AS qty
      FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY d.Year),
mv AS (SELECT m.*, y.Year,
         CASE mord WHEN 0 THEN sales WHEN 1 THEN CASE WHEN sales IS NOT NULL OR cost IS NOT NULL THEN coalesce(sales, 0) - coalesce(cost, 0) END ELSE qty END AS v
       FROM m, y),
p AS (SELECT m.metric, m.mord,
        (SELECT v FROM mv WHERE mv.mord = m.mord AND mv.Year = 2024) AS cur,
        (SELECT v FROM mv WHERE mv.mord = m.mord AND mv.Year = 2023) AS py FROM m),
q AS (SELECT p.*, CASE WHEN cur IS NOT NULL AND py IS NOT NULL THEN cur - py END AS yoy FROM p)
SELECT * FROM (
  SELECT metric, mord, name, ord,
    CASE name WHEN 'Current' THEN cur WHEN 'PY' THEN py WHEN 'YoY' THEN yoy ELSE yoy / nullif(py, 0) END AS v
  FROM q, ti)
WHERE v IS NOT NULL
ORDER BY mord, ord
