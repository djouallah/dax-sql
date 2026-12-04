-- per Quantity: r = DISTINCTCOUNT(CustomerKey) / (TQ, blank when TQ == 0); a number over blank is +Infinity
WITH g AS (
  SELECT s.Quantity,
         CAST(COUNT(DISTINCT s.CustomerKey) + MAX(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END) AS DOUBLE) AS c,
         SUM(s.Quantity) AS tq
  FROM Sales AS s GROUP BY s.Quantity
)
SELECT Quantity,
       CASE WHEN tq IS NULL OR tq = 0 THEN
              CASE WHEN c > 0 THEN 'Infinity'::DOUBLE WHEN c < 0 THEN '-Infinity'::DOUBLE ELSE NULL END
            ELSE c / tq END AS r
FROM g
