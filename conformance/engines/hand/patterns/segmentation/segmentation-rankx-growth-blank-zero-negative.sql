-- German customers: 2023 sales less 2022 sales (blank as 0), 0 within 1,000, blank with neither
-- year; ranked among them with a blank as 0.
WITH cs AS (
  SELECT x.CustomerKey, sum(x.Quantity * x."Net Price") FILTER (WHERE d.Year = 2023) AS cur,
    sum(x.Quantity * x."Net Price") FILTER (WHERE d.Year = 2022) AS prev
  FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date" GROUP BY ALL),
g AS (
  SELECT c.Customer, sum(cs.cur) AS cur, sum(cs.prev) AS prev FROM Customer c LEFT JOIN cs ON cs.CustomerKey = c.CustomerKey
  WHERE c.Country = 'Germany' GROUP BY ALL),
r AS (SELECT Customer, CASE WHEN cur IS NOT NULL OR prev IS NOT NULL THEN
        CASE WHEN abs(coalesce(cur, 0) - coalesce(prev, 0)) < 1000 THEN 0 ELSE coalesce(cur, 0) - coalesce(prev, 0) END END AS gr FROM g)
SELECT Customer, gr,
  dense_rank() OVER (ORDER BY coalesce(gr, 0) DESC), rank() OVER (ORDER BY coalesce(gr, 0) DESC), dense_rank() OVER (ORDER BY coalesce(gr, 0) ASC)
FROM r ORDER BY Customer COLLATE en_us
