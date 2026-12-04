-- 2023 and 2024 by quarter: stock on the quarter's last snapshot date (Current), on the same
-- quarter a year before (PY), and their difference when both exist (YoY).
WITH q AS (SELECT Year, Quarter, min("Date") AS lo, max("Date") AS hi FROM "Date" GROUP BY Year, Quarter),
qs AS (SELECT q.Year, q.Quarter,
  (SELECT sum("On Hand") FROM Inventory WHERE "Date" = (SELECT max("Date") FROM Inventory WHERE "Date" BETWEEN q.lo AND q.hi)) AS st
  FROM q),
ti(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2)),
r AS (SELECT c.Year, c.Quarter, ti.name, ti.ord,
  CASE ti.ord WHEN 0 THEN c.st WHEN 1 THEN p.st ELSE CASE WHEN c.st IS NOT NULL AND p.st IS NOT NULL THEN c.st - p.st END END AS v
  FROM qs c LEFT JOIN qs p ON p.Year = c.Year - 1 AND p.Quarter = c.Quarter CROSS JOIN ti
  WHERE c.Year IN (2023, 2024))
SELECT * FROM r WHERE v IS NOT NULL ORDER BY Year, Quarter, ord
