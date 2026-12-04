-- Sales by year and quarter, and the sales of the year's previous quarter among those rows.
WITH t AS (SELECT d.Year, d.Quarter, sum(s.Quantity * s."Net Price") AS sales
           FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY ALL)
SELECT Year, Quarter, sales, lag(sales) OVER (PARTITION BY Year ORDER BY Quarter)
FROM t
ORDER BY Year, Quarter
