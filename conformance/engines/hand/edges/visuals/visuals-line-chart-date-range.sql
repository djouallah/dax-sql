-- per Date in February 2024: Sales Amount on the day, Sales PY on the same day a year back
-- (29 February to 28 February); days with both blank dropped
WITH amt AS (
  SELECT s."Order Date" AS d, SUM(s.Quantity * s."Unit Price") AS a FROM Sales AS s GROUP BY 1
), days AS (
  SELECT d."Date" AS dt, (d."Date" - INTERVAL 1 YEAR)::DATE AS py FROM "Date" AS d
  WHERE d."Date" >= DATE '2024-02-01' AND d."Date" < DATE '2024-03-01'
)
SELECT days.dt, cur.a, prev.a
FROM days
LEFT JOIN amt AS cur ON cur.d = days.dt
LEFT JOIN amt AS prev ON prev.d = days.py AND prev.d IN (SELECT "Date" FROM "Date")
WHERE cur.a IS NOT NULL OR prev.a IS NOT NULL
ORDER BY days.dt
