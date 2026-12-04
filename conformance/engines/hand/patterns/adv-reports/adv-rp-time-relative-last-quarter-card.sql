-- 2024-10-01 to 2024-12-31: sales; sales of the quarter before; the change against the same dates a
-- year back over those (when both exist); customers of the period whose first order is in it or later.
WITH s AS (SELECT "Order Date"::DATE AS d, CustomerKey AS ck, Quantity * "Net Price" AS amt FROM Sales),
v AS (
  SELECT
    (SELECT SUM(amt) FROM s WHERE d BETWEEN DATE '2024-10-01' AND DATE '2024-12-31') AS cur,
    (SELECT SUM(amt) FROM s WHERE d BETWEEN DATE '2024-07-01' AND DATE '2024-09-30') AS pq,
    (SELECT SUM(amt) FROM s WHERE d BETWEEN DATE '2023-10-01' AND DATE '2023-12-31') AS py,
    (SELECT NULLIF(COUNT(*), 0) FROM (SELECT DISTINCT ck FROM s WHERE d BETWEEN DATE '2024-10-01' AND DATE '2024-12-31') c
       WHERE (SELECT MIN(d) FROM s x WHERE x.ck = c.ck) >= DATE '2024-10-01') AS newc
)
SELECT cur, pq, CASE WHEN cur IS NOT NULL AND py IS NOT NULL AND py <> 0 THEN (cur - py) / py END, newc FROM v
