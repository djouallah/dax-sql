-- Fiscal 2024 Bikes budget by Time Intelligence item and ordinal: each row's item applied (Current,
-- PY by same period last year, YoY, YoY % = YoY / PY, YTD to the last selected date, MAT the year
-- to it). A CALCULATE filter on the item name selects that item on every row: the ordinal does not
-- pick the item.
WITH items(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)),
     bikes AS (
  SELECT b.YearMonth, SUM(b.Budget) AS v FROM Budget b JOIN Category c ON c.CategoryKey = b.CategoryKey
  WHERE c.Category = 'Bikes' GROUP BY ALL),
     sel AS (SELECT * FROM "Date" WHERE "Fiscal Year" = 2024),
     mx AS (SELECT MAX("Date") AS d FROM sel),
     cur AS (SELECT "Date" FROM sel),
     py AS (SELECT d."Date" FROM "Date" d WHERE d."Date" IN (SELECT "Date" - INTERVAL 1 YEAR FROM sel)),
     ytd AS (SELECT d."Date" FROM "Date" d, mx WHERE d."Year" = year(mx.d) AND d."Date" <= mx.d),
     mat AS (SELECT d."Date" FROM "Date" d, mx WHERE d."Date" > mx.d - INTERVAL 1 YEAR AND d."Date" <= mx.d),
     v AS (
  SELECT (SELECT SUM(v) FROM bikes WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE "Date" IN (SELECT "Date" FROM cur))) AS c,
         (SELECT SUM(v) FROM bikes WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE "Date" IN (SELECT "Date" FROM py))) AS p,
         (SELECT SUM(v) FROM bikes WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE "Date" IN (SELECT "Date" FROM ytd))) AS y,
         (SELECT SUM(v) FROM bikes WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE "Date" IN (SELECT "Date" FROM mat))) AS m),
     calc AS (
  SELECT i.name, i.ord,
         CASE i.ord WHEN 0 THEN CAST(c AS DOUBLE) WHEN 1 THEN p
                    WHEN 2 THEN CASE WHEN c IS NOT NULL AND p IS NOT NULL THEN c - p END
                    WHEN 3 THEN CAST(CASE WHEN c IS NOT NULL AND p IS NOT NULL THEN c - p END AS DOUBLE) / NULLIF(p, 0)
                    WHEN 4 THEN y WHEN 5 THEN m END AS b,
         y AS fy, c AS fc
  FROM items i CROSS JOIN v)
SELECT name, ord, b, fy, fc FROM calc WHERE b IS NOT NULL OR fy IS NOT NULL OR fc IS NOT NULL
ORDER BY ord
