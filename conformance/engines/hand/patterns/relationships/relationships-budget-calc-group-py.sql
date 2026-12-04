-- By year and Time Intelligence item: Current, PY (same period last year: the previous year's dates
-- the Date table has), YoY (both nonblank) and YoY % (YoY over PY), applied to the budget (reached
-- through YearMonth) and to sales.
WITH items(name, ord) AS (VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3)),
     years AS (SELECT DISTINCT "Year" FROM "Date"),
     bud AS (
  SELECT y."Year", SUM(b.Budget) AS v FROM (SELECT DISTINCT "Year", YearMonth FROM "Date") y
  JOIN Budget b ON b.YearMonth = y.YearMonth GROUP BY ALL),
     sal AS (
  SELECT d."Year", SUM(s.Quantity * s."Net Price") AS v
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
     base AS (
  SELECT y."Year", b0.v AS bc, b1.v AS bp, s0.v AS sc, s1.v AS sp
  FROM years y LEFT JOIN bud b0 ON b0."Year" = y."Year" LEFT JOIN bud b1 ON b1."Year" = y."Year" - 1
  LEFT JOIN sal s0 ON s0."Year" = y."Year" LEFT JOIN sal s1 ON s1."Year" = y."Year" - 1),
     calc AS (
  SELECT base."Year", i.name, i.ord,
         CASE i.ord WHEN 0 THEN CAST(bc AS DOUBLE) WHEN 1 THEN bp WHEN 2 THEN bc - bp
                    WHEN 3 THEN CAST(bc - bp AS DOUBLE) / NULLIF(bp, 0) END AS b,
         CASE i.ord WHEN 0 THEN sc WHEN 1 THEN sp WHEN 2 THEN sc - sp
                    WHEN 3 THEN (sc - sp) / NULLIF(sp, 0) END AS s
  FROM base CROSS JOIN items i)
SELECT "Year", name, b, s FROM calc WHERE b IS NOT NULL OR s IS NOT NULL
ORDER BY "Year", name
