-- each year (Date's blank row included) by each Adjust item: Current by Order Date, PY the year
-- before, YTD the whole year (to its last date), Shipped by Ship Date (unknown/NULL ship dates on
-- the blank row), Per Customer divides Sales Amount and Total Quantity by Customers No Blank
WITH y AS (SELECT DISTINCT "Year" AS yr FROM "Date" UNION SELECT NULL),
s AS (
  SELECT od."Year" AS oy, sd."Year" AS sy, s.CustomerKey, s.Quantity,
         s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  LEFT JOIN "Date" od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" sd ON sd."Date" = s."Ship Date"
),
base AS (  -- measures by order year and by ship year
  SELECT 'o' AS rel, oy AS yr, SUM(amt) AS amt, SUM(Quantity) AS qty, COUNT(*) AS lines,
         NULLIF(COUNT(DISTINCT CustomerKey), 0) AS cnb
  FROM s GROUP BY oy
  UNION ALL
  SELECT 's', sy, SUM(amt), SUM(Quantity), COUNT(*), NULLIF(COUNT(DISTINCT CustomerKey), 0)
  FROM s GROUP BY sy
),
items AS (
  SELECT y.yr, 'Current' AS item, b.amt, b.qty, b.lines, b.cnb
  FROM y LEFT JOIN base b ON b.rel = 'o' AND b.yr IS NOT DISTINCT FROM y.yr AND y.yr IS NOT NULL
  UNION ALL
  SELECT y.yr, 'PY', b.amt, b.qty, b.lines, b.cnb
  FROM y LEFT JOIN base b ON b.rel = 'o' AND b.yr = y.yr - 1
  UNION ALL
  SELECT y.yr, 'YTD', b.amt, b.qty, b.lines, b.cnb
  FROM y LEFT JOIN base b ON b.rel = 'o' AND b.yr = y.yr
  UNION ALL
  SELECT y.yr, 'Shipped', b.amt, b.qty, b.lines, b.cnb
  FROM y LEFT JOIN base b ON b.rel = 's' AND b.yr IS NOT DISTINCT FROM y.yr
  UNION ALL
  SELECT y.yr, 'Per Customer', b.amt / b.cnb, b.qty / b.cnb, b.lines, b.cnb
  FROM y LEFT JOIN base b ON b.rel = 'o' AND b.yr IS NOT DISTINCT FROM y.yr AND y.yr IS NOT NULL
)
SELECT yr, item, amt, qty, lines, cnb FROM items
WHERE COALESCE(amt, qty, lines, cnb) IS NOT NULL
ORDER BY yr NULLS FIRST, lower(item)
