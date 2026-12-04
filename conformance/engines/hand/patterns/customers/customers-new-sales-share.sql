-- Per year and country: sales of the year's new buyers (first order ever in the year or later), all sales, the share.
WITH f AS (SELECT CustomerKey, min("Order Date") AS first FROM Sales GROUP BY ALL),
yl AS (SELECT Year, min(Date) AS lo FROM "Date" GROUP BY ALL),
r AS (
  SELECT d.Year, c.Country,
         sum(s.Quantity * s."Net Price") FILTER (WHERE f.first >= yl.lo) AS ns,
         sum(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d.Date = s."Order Date"
  JOIN f ON f.CustomerKey = s.CustomerKey JOIN yl ON yl.Year = d.Year
  GROUP BY d.Year, c.Country)
SELECT Year, Country, ns, amt, ns / nullif(amt, 0) FROM r ORDER BY Year, Country
