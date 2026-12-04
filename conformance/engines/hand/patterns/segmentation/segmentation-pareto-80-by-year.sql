-- Per year: customers, and how many customers' running total (each customer plus every customer
-- selling at least as much) stays within 80% of the year's sales.
WITH cs AS (
  SELECT d.Year, x.CustomerKey, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date" GROUP BY ALL),
cum AS (SELECT a.Year, a.CustomerKey, (SELECT sum(b.s) FROM cs b WHERE b.Year = a.Year AND b.s >= a.s) AS c,
          (SELECT sum(b.s) FROM cs b WHERE b.Year = a.Year) AS tot FROM cs a)
SELECT Year, count(*), nullif(count(*) FILTER (WHERE c <= 0.8 * tot), 0) FROM cum GROUP BY Year ORDER BY Year
