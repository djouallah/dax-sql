-- Per year and quarter: running totals up to the quarter's last date, by order date and by delivery date.
WITH q AS (SELECT Year, Quarter, max(Date) AS last FROM "Date" GROUP BY ALL),
r AS (
  SELECT q.Year, q.Quarter,
         (SELECT sum(s.Quantity * s."Net Price") FROM Sales s WHERE s."Order Date" <= q.last) AS o,
         (SELECT sum(s.Quantity * s."Net Price") FROM Sales s WHERE s."Delivery Date" <= q.last) AS dl
  FROM q)
SELECT * FROM r WHERE o IS NOT NULL OR dl IS NOT NULL ORDER BY Year, Quarter
