-- Returning customers (first order ever before the year) by year under each Time Intelligence item.
WITH y AS (SELECT DISTINCT "Year" AS y FROM "Date"),
f AS (SELECT CustomerKey, min("Order Date") AS firstever FROM Sales GROUP BY ALL),
b AS (SELECT DISTINCT year(s."Order Date") AS y, s.CustomerKey FROM Sales s),
cur AS (
  SELECT y.y, (SELECT nullif(count(*), 0) FROM b JOIN f USING (CustomerKey)
               WHERE b.y = y.y AND f.firstever < make_date(y.y, 1, 1)) AS v FROM y),
py AS (SELECT y.y, (SELECT v FROM cur WHERE cur.y = y.y - 1) AS v FROM y),
yoy AS (SELECT cur.y, CASE WHEN cur.v IS NOT NULL AND py.v IS NOT NULL THEN cur.v - py.v END AS v
        FROM cur JOIN py USING (y)),
items AS (
  SELECT y, 'Current' AS item, v::DOUBLE AS v FROM cur
  UNION ALL SELECT y, 'PY', v FROM py
  UNION ALL SELECT y, 'YoY', v FROM yoy
  UNION ALL SELECT yoy.y, 'YoY %', CASE WHEN py.v <> 0 THEN yoy.v / py.v END FROM yoy JOIN py USING (y)
  UNION ALL SELECT y, 'YTD', v FROM cur
  UNION ALL SELECT y, 'MAT', v FROM cur)
SELECT y, item, v FROM items WHERE v IS NOT NULL
