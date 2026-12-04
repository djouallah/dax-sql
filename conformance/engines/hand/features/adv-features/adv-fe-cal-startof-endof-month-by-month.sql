WITH s AS (SELECT d.*, x.amt FROM "Date" d LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
g AS (SELECT "Month", MIN("Date") AS st, MAX("Date") AS en FROM s GROUP BY ALL),
r AS (
  SELECT g."Month", g.st AS "start", g.en AS "end",
    (SELECT amt FROM s WHERE s."Date" = g.st) AS start_sales,
    (SELECT amt FROM s WHERE s."Date" = g.en) AS end_sales
  FROM g
)
SELECT * FROM r ORDER BY "Month"
