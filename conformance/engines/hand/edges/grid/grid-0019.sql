SELECT * FROM (
  SELECT "Line Number" AS ln, SUM(Quantity * "Unit Price") AS v FROM Sales GROUP BY "Line Number"
  UNION ALL
  SELECT NULL, SUM(Quantity * "Unit Price") FROM Sales
) ORDER BY ln IS NULL, ln
