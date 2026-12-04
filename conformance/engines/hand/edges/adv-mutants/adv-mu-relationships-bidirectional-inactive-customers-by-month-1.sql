-- 2024 by Year Month: sales lines (by order date), the customers of those sales (Customer is
-- filtered back by Sales), the customers of the sales shipped that month (the inactive ship-date
-- relationship), the amount shipped that month; a month with all four blank dropped
WITH months AS (
  SELECT DISTINCT "Year Month" FROM "Date" WHERE Year = 2024
), o AS (
  SELECT d."Year Month", s.CustomerKey FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Order Date"
), sh AS (
  SELECT d."Year Month", s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Ship Date"
), r AS (
  SELECT m."Year Month",
    (SELECT nullif(COUNT(*), 0) FROM o WHERE o."Year Month" = m."Year Month") AS lines,
    (SELECT nullif(COUNT(*), 0) FROM Customer AS c WHERE c.CustomerKey IN (SELECT CustomerKey FROM o WHERE o."Year Month" = m."Year Month")) AS active,
    (SELECT nullif(COUNT(*), 0) FROM Customer AS c WHERE c.CustomerKey IN (SELECT CustomerKey FROM sh WHERE sh."Year Month" = m."Year Month")) AS active_ship,
    (SELECT SUM(amt) FROM sh WHERE sh."Year Month" = m."Year Month") AS shipped
  FROM months AS m
)
SELECT * FROM r
WHERE lines IS NOT NULL OR active IS NOT NULL OR active_ship IS NOT NULL OR shipped IS NOT NULL
ORDER BY "Year Month"
