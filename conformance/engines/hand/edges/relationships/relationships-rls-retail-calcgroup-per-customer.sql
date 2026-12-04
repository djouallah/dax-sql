-- Retail role (retail customers' lines only), 2024, each Adjust item: Current and YTD (the whole
-- year) by Order Date, PY 2023, Shipped by Ship Date, Per Customer divides Sales Amount, Margin
-- and Total Quantity by Customers No Blank
WITH s AS (
  SELECT od."Year" AS oy, sd."Year" AS sy, s.CustomerKey, s.Quantity,
         s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s
  LEFT JOIN "Date" od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" sd ON sd."Date" = s."Ship Date"
  WHERE s.CustomerKey IN (SELECT CustomerKey FROM Customer WHERE Segment = 'Retail')
),
agg AS (
  SELECT 'o' AS rel, oy AS yr, SUM(amt) AS amt, SUM(amt) - SUM(cost) AS margin, SUM(Quantity) AS qty,
         NULLIF(COUNT(DISTINCT CustomerKey), 0) AS cnb, NULLIF(COUNT(*), 0) AS lines
  FROM s GROUP BY oy
  UNION ALL
  SELECT 's', sy, SUM(amt), SUM(amt) - SUM(cost), SUM(Quantity), NULLIF(COUNT(DISTINCT CustomerKey), 0), NULLIF(COUNT(*), 0)
  FROM s GROUP BY sy
),
items AS (
  SELECT 'Current' AS item, amt, margin, qty, cnb, lines FROM agg WHERE rel = 'o' AND yr = 2024
  UNION ALL SELECT 'PY', amt, margin, qty, cnb, lines FROM agg WHERE rel = 'o' AND yr = 2023
  UNION ALL SELECT 'YTD', amt, margin, qty, cnb, lines FROM agg WHERE rel = 'o' AND yr = 2024
  UNION ALL SELECT 'Shipped', amt, margin, qty, cnb, lines FROM agg WHERE rel = 's' AND yr = 2024
  UNION ALL SELECT 'Per Customer', amt / cnb, margin / cnb, qty / cnb, cnb, lines FROM agg WHERE rel = 'o' AND yr = 2024
)
SELECT * FROM items WHERE COALESCE(amt, margin, qty, cnb, lines) IS NOT NULL ORDER BY lower(item)
