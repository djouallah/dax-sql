-- grouped by Week: DATEADD a week forward gives the next week of the table; the blank row is a week of its own before
-- the first, whose next is the first week
WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
wk AS (SELECT "Week", LEAD("Week") OVER (ORDER BY "Week" NULLS FIRST) AS nxt FROM (SELECT DISTINCT "Week" FROM "Date" UNION SELECT NULL)),
ws AS (SELECT d."Week", SUM(amt) AS amt FROM "Date" d JOIN s USING ("Date") GROUP BY ALL),
wn AS (SELECT "Week", CASE WHEN COUNT(DISTINCT "Week Name") = 1 THEN MIN("Week Name") END AS nm FROM "Date" GROUP BY ALL),
r AS (
  SELECT wk."Week",
    (SELECT amt FROM ws WHERE ws."Week" = wk."Week") AS sales,
    (SELECT amt FROM ws WHERE ws."Week" = wk.nxt) AS nw,
    (SELECT nm FROM wn WHERE wn."Week" = wk.nxt) AS nw_name
  FROM wk
)
SELECT * FROM r WHERE COALESCE(CAST(sales AS VARCHAR), CAST(nw AS VARCHAR), nw_name) IS NOT NULL ORDER BY "Week" NULLS FIRST
