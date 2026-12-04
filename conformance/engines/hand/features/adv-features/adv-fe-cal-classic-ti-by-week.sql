WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
wk AS (SELECT "Week", LAG("Week") OVER (ORDER BY "Week") AS prev FROM (SELECT DISTINCT "Week" FROM "Date")),
dd AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY "Week" ORDER BY "Date") AS pos, COUNT(*) OVER (PARTITION BY "Week") AS n FROM "Date"),
g AS (SELECT "Week", MAX("Date") AS maxd FROM "Date" GROUP BY ALL),
r AS (
  SELECT g."Week",
    (SELECT SUM(amt) FROM s JOIN dd USING ("Date") WHERE dd."Week" = g."Week") AS sales,
    (SELECT SUM(amt) FROM s WHERE year(s."Date") = year(g.maxd) AND s."Date" <= g.maxd AND s."Date" IN (SELECT "Date" FROM "Date")) AS ytd,
    (SELECT SUM(amt) FROM s WHERE s."Date" IN (SELECT "Date" - 7 FROM dd WHERE dd."Week" = g."Week") AND s."Date" IN (SELECT "Date" FROM "Date")) AS pw7,
    (SELECT SUM(amt) FROM s JOIN dd t USING ("Date") WHERE t."Week" = wk.prev
       AND t.pos IN (SELECT LEAST(c.pos, t.n) FROM dd c WHERE c."Week" = g."Week")) AS cal_pw
  FROM g JOIN wk USING ("Week")
)
SELECT * FROM r WHERE COALESCE(sales, ytd, pw7, cal_pw) IS NOT NULL ORDER BY "Week"
