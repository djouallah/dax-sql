-- SUMMARIZECOLUMNS('Adjust'[Adjust], CALCULATE(DIVIDE(CALCULATE(COUNTROWS('Customer'),
-- ALLSELECTED(Weekend)), CALCULATE(TOTALYTD([Customers], 'Date'[Date]), ALL(Region))),
-- KEEPFILTERS(Color IN {"zz-none", "Blue", "Red"}))). The items change only the measure [Customers]:
-- numerator: the customers (Customer's rows) with a sale of a Blue or Red product (Sales reaches
-- Customer both ways); denominator: the distinct customer keys (a blank one counts) of those sales
-- in the calendar's last year (YTD of every date) -- PY: the year before; Shipped: shipped in that
-- year; Current, YTD, Per Customer (Customers is not among its measures): as is.
WITH items AS (SELECT * FROM (VALUES ('Current'), ('PY'), ('YTD'), ('Shipped'), ('Per Customer')) v(Adjust)),
s AS (
  SELECT x.CustomerKey, od.Year AS oy, sd.Year AS sy
  FROM Sales x JOIN Product p ON p.ProductKey = x.ProductKey
  LEFT JOIN "Date" od ON od."Date" = x."Order Date" LEFT JOIN "Date" sd ON sd."Date" = x."Ship Date"
  WHERE p.Color IN ('zz-none', 'Blue', 'Red')
),
ly AS (SELECT year(MAX("Date")) AS y FROM "Date"),
num AS (SELECT COUNT(*) AS n FROM Customer WHERE CustomerKey IN (SELECT CustomerKey FROM s)),
den AS (
  SELECT i.Adjust,
    CASE i.Adjust
      WHEN 'PY' THEN (SELECT COUNT(DISTINCT COALESCE(CustomerKey, -1)) FROM s WHERE oy = (SELECT y FROM ly) - 1)
      WHEN 'Shipped' THEN (SELECT COUNT(DISTINCT COALESCE(CustomerKey, -1)) FROM s WHERE sy = (SELECT y FROM ly))
      ELSE (SELECT COUNT(DISTINCT COALESCE(CustomerKey, -1)) FROM s WHERE oy = (SELECT y FROM ly)) END AS d
  FROM items i
)
SELECT den.Adjust, CASE WHEN den.d <> 0 THEN num.n / den.d END AS m0
FROM den CROSS JOIN num
WHERE den.d <> 0 AND num.n <> 0
