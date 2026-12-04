WITH dd AS (
  SELECT "Date", "Week", ROW_NUMBER() OVER (PARTITION BY "Week" ORDER BY "Date") AS pos FROM "Date"
),
wk AS (SELECT "Week", LAG("Week") OVER (ORDER BY "Week") AS prev_week FROM (SELECT DISTINCT "Week" FROM "Date")),
s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
r AS (
  SELECT dd."Date",
    (SELECT amt FROM s WHERE s."Date" = dd."Date") AS sales,
    (SELECT SUM(s.amt) FROM dd p JOIN s ON s."Date" = p."Date" WHERE p."Week" = wk.prev_week AND p.pos = dd.pos) AS pw
  FROM dd JOIN wk USING ("Week")
  WHERE dd."Week" IN (202402, 202501)
)
SELECT * FROM r WHERE sales IS NOT NULL OR pw IS NOT NULL ORDER BY "Date"
