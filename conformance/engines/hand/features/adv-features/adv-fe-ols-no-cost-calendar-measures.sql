-- By quarter: YTD to the quarter's last date in that year; PY the same quarter of the year before
WITH s AS (SELECT d.*, x.amt FROM "Date" d LEFT JOIN (SELECT "Date", SUM(Amount) AS amt FROM Sales GROUP BY ALL) x USING ("Date")),
q AS (SELECT "Quarter Name", "Quarter", ANY_VALUE("Year") AS yr, MAX("Quarter") % 10 AS qn, SUM(amt) AS sales, MAX("Date") AS maxd FROM s GROUP BY ALL),
y AS (SELECT "Year", LAG("Year") OVER (ORDER BY "Year") AS prev FROM (SELECT DISTINCT "Year" FROM "Date")),
r AS (
  SELECT q."Quarter Name", q."Quarter", q.sales,
    (SELECT SUM(amt) FROM s WHERE s."Year" = q.yr AND s."Date" <= q.maxd) AS ytd,
    (SELECT SUM(amt) FROM s WHERE s."Year" = y.prev AND s."Quarter" % 10 = q.qn) AS py
  FROM q JOIN y ON y."Year" = q.yr
)
SELECT * FROM r WHERE COALESCE(sales, ytd, py) IS NOT NULL ORDER BY "Quarter"
