-- per Line Number plus the grand total (Line Number blank, last); v = DISTINCTCOUNTNOBLANK(CustomerKey)
SELECT "Line Number", v FROM (
  SELECT s."Line Number", NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v, 0 AS lvl
  FROM Sales AS s GROUP BY s."Line Number"
  UNION ALL
  SELECT NULL, NULLIF(COUNT(DISTINCT s.CustomerKey), 0), 1 FROM Sales AS s
) AS u
ORDER BY ("Line Number" IS NULL), "Line Number", lvl
