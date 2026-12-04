WITH s AS (SELECT d.*, x.amt FROM "Date" d LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
r AS (
  SELECT a."Day of Week", a."Day Name", a.amt AS sales,
    (SELECT SUM(amt) FROM s WHERE s."Week" = a."Week" AND s."Date" <= a."Date") AS wtd
  FROM s a WHERE a."Week" = 202409
)
SELECT * FROM r WHERE COALESCE(sales, wtd) IS NOT NULL ORDER BY "Day of Week"
