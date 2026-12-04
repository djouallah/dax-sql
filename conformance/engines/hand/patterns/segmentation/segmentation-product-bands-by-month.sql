-- 2024 by month and band: products whose month's sales fall in the band.
WITH ps AS (
  SELECT d.Month, x.ProductKey, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date"
  WHERE d.Year = 2024 GROUP BY ALL)
SELECT ps.Month, g.Segment, count(*) AS n FROM ps JOIN Segments g ON ps.s >= g."Min Sales" AND ps.s < g."Max Sales"
GROUP BY ps.Month, g.Segment ORDER BY ps.Month, g.Segment COLLATE en_us
