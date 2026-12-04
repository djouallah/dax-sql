SELECT "Line Number", v FROM (
  SELECT "Line Number", COUNT(*) AS v, 0 AS lvl FROM Sales GROUP BY "Line Number"
  UNION ALL SELECT NULL, COUNT(*), 1 FROM Sales
) ORDER BY "Line Number" IS NULL, "Line Number", lvl
