-- German sales by year and quarter with ROLLUP: every row's extensions stay filtered by its group's
-- Sales rows, so each removal still gives the row's sales.
WITH s AS (
  SELECT d.Year, d.Quarter, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s."Order Date"
  WHERE c.Country = 'Germany'),
g AS (
  SELECT Year, Quarter, grouping(Year) = 1 AS yt, grouping(Quarter) = 1 AS qt, SUM(amt) AS sales
  FROM s GROUP BY ROLLUP (Year, Quarter))
SELECT Year, Quarter, sales, yt, qt, sales, sales, sales, sales
FROM g ORDER BY yt, Year, qt, Quarter
