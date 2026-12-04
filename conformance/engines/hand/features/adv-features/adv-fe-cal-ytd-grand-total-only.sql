WITH s AS (SELECT dt.*, x.amt FROM "Date" dt LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
m AS (SELECT * FROM "Date" WHERE "Date" = (SELECT MAX("Date") FROM "Date")),
y AS (SELECT "Year", LAG("Year") OVER (ORDER BY "Year") AS prev FROM (SELECT DISTINCT "Year" FROM "Date"))
SELECT
  (SELECT SUM(amt) FROM s, m WHERE s."Year" = m."Year" AND s."Date" <= m."Date") AS ytd,
  (SELECT SUM(amt) FROM s, m WHERE s."Quarter" = m."Quarter" AND s."Date" <= m."Date") AS qtd,
  (SELECT SUM(amt) FROM s, m WHERE s."Month" = m."Month" AND s."Date" <= m."Date") AS mtd,
  (SELECT SUM(amt) FROM s WHERE s."Year" IN (SELECT prev FROM y)) AS py,
  (SELECT SUM(amt) FROM s, m WHERE s."Week Year" = m."Week Year" AND s."Date" <= m."Date") AS wytd,
  (SELECT SUM(amt) FROM s, m WHERE s."Week" = m."Week" AND s."Date" <= m."Date") AS wtd
