WITH s AS (SELECT dt.*, x.amt FROM "Date" dt LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
y AS (SELECT "Year", LAG("Year") OVER (ORDER BY "Year") AS prev FROM (SELECT DISTINCT "Year" FROM "Date")),
g AS (
  SELECT "Year", "Month", GROUPING("Year") AS ty, GROUPING("Month") AS tm, SUM(amt) AS sales, MAX("Date") AS maxd,
    LIST(DISTINCT "Year") AS yrs, LIST(DISTINCT "Month Number") AS mns
  FROM s GROUP BY ROLLUP ("Year", "Month")
),
r AS (
  SELECT g.*,
    (SELECT SUM(amt) FROM s WHERE s."Year" = (SELECT "Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS ytd,
    (SELECT SUM(amt) FROM s WHERE s."Quarter" = (SELECT "Quarter" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS qtd,
    (SELECT SUM(amt) FROM s JOIN y ON y.prev = s."Year" WHERE list_contains(g.yrs, y."Year")
       AND (g.tm = 1 OR list_contains(g.mns, s."Month Number"))) AS py
  FROM g
)
SELECT "Year", "Month", ty = 1 AS "TY", tm = 1 AS "TM", sales, ytd, qtd, py FROM r
WHERE COALESCE(sales, ytd, qtd, py) IS NOT NULL
ORDER BY ty DESC, "Year", tm DESC, "Month"
