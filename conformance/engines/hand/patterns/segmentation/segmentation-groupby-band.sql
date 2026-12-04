-- Each customer (and Customer's blank row) with its 2023 sales and the band they fall in, grouped by band.
WITH cs AS (
  SELECT x.CustomerKey, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date"
  WHERE d.Year = 2023 GROUP BY ALL),
c AS (
  SELECT c.Customer, cs.s,
    CASE WHEN cs.s IS NOT NULL THEN (SELECT max(g.Segment) FROM Segments g WHERE cs.s >= g."Min Sales" AND cs.s < g."Max Sales") END AS band
  FROM (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL) c LEFT JOIN cs ON cs.CustomerKey = c.CustomerKey)
SELECT band, count(*), sum(s) FROM c GROUP BY band
