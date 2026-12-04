-- Per Date[Year]: each filter on the marked date table's key (TREATAS, DATESBETWEEN, a table of
-- its lineage) removes the year filter of the row.
WITH y AS (SELECT DISTINCT "Year" FROM "Date" UNION SELECT NULL),
s AS (SELECT d."Date", d."Month", s.Amount FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate),
m AS (
  SELECT y."Year",
    (SELECT SUM(Amount) FROM s WHERE s."Date" IN (DATE '2024-01-10', DATE '2023-01-15')) AS treatas,
    (SELECT SUM(Amount) FROM s WHERE s."Date" BETWEEN DATE '2023-12-01' AND DATE '2024-01-31') AS btw,
    (SELECT SUM(Amount) FROM s WHERE s."Month" = 1) AS vals
  FROM y)
SELECT * FROM m WHERE treatas IS NOT NULL OR btw IS NOT NULL OR vals IS NOT NULL ORDER BY "Year" NULLS FIRST
