-- ADDCOLUMNS(CROSSJOIN(VALUES(Product), VALUES(Color)), CALCULATE(ABS(SUM(Quantity)),
-- DATESINPERIOD('Date'[Date], 2024-10-04, -1, MONTH))): every pair of values (blank rows too), the
-- quantity of the pair's sales ordered from 2024-09-05 to 2024-10-04 (a sale of no known product:
-- blank name and color)
WITH pr AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
co AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (
  SELECT p.Product, p.Color, x.Quantity
  FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Order Date"
  WHERE d."Date" > DATE '2024-10-04' - INTERVAL 1 MONTH AND d."Date" <= DATE '2024-10-04'
)
SELECT pr.Product, co.Color,
  abs((SELECT SUM(Quantity) FROM s WHERE s.Product IS NOT DISTINCT FROM pr.Product AND s.Color IS NOT DISTINCT FROM co.Color)) AS m0
FROM pr CROSS JOIN co
