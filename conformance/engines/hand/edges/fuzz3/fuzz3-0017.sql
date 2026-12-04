-- CALCULATETABLE(SUMMARIZECOLUMNS('Customer'[City], MAXX(VALUES(City), [Share In Scope]),
-- [Shipped Amount]), Region = "Asia Pacific"). The region reaches Sales through the stores and
-- Customer through Sales (both directions): a city is there when one of its customers bought in an
-- Asia Pacific store (Share In Scope is 1, neither Product nor Brand in scope); Shipped Amount has
-- no date filter to move: the city's sales in those stores. Sales of no known customer: the
-- Customer blank row (blank city), there only for Shipped Amount.
WITH s AS (
  SELECT x.CustomerKey, c.City, x.Quantity * x."Unit Price" AS amt
  FROM Sales x
  JOIN Store st ON st.StoreKey = x.StoreKey
  JOIN Country co ON co.CountryKey = st.CountryKey
  JOIN Region r ON r.RegionKey = co.RegionKey
  LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey
  WHERE r.Region = 'Asia Pacific'
)
SELECT City,
  CASE WHEN COUNT(*) FILTER (WHERE CustomerKey IN (SELECT CustomerKey FROM Customer)) > 0 THEN 1 END AS m0,
  SUM(amt) AS m1
FROM s GROUP BY City
