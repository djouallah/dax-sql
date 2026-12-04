-- Each customer key (and Customer's blank row): first and last order date up to 2024-02-29, banded by
-- days since the last one, grouped by band.
WITH cs AS (SELECT CustomerKey, min("Order Date") AS f, max("Order Date") AS l FROM Sales WHERE "Order Date" <= DATE '2024-02-29' GROUP BY ALL),
c AS (
  SELECT k.CustomerKey, cs.f, cs.l,
    CASE WHEN cs.l IS NULL THEN 'Never'
         WHEN DATE '2024-02-29' - cs.l <= 90 THEN 'Active'
         WHEN DATE '2024-02-29' - cs.l <= 365 THEN 'Lapsing' ELSE 'Lost' END AS band
  FROM (SELECT CustomerKey FROM Customer UNION ALL SELECT NULL) k LEFT JOIN cs ON cs.CustomerKey = k.CustomerKey)
SELECT band, count(*), min(f), max(f), max(l) FROM c GROUP BY band ORDER BY band COLLATE en_us
