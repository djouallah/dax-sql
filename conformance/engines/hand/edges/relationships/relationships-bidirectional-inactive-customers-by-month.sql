-- per Year Month (Date's blank row included): the month's lines filter Customer both ways
-- (COUNTROWS(Customer): the customers reached, not the blank row); the
-- inactive customers are ALL(Customer[CustomerKey]) (its keys and the blank row) less those reached
WITH ym AS (SELECT DISTINCT "Year Month" AS ym FROM "Date" UNION SELECT NULL),
s AS (
  SELECT d."Year Month" AS ym,
         CASE WHEN s.CustomerKey IN (SELECT CustomerKey FROM Customer) THEN s.CustomerKey END AS ck
  FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date"
),
allc AS (SELECT COUNT(DISTINCT CustomerKey) + 1 AS n FROM Customer),
m AS (
  SELECT ym.ym,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.ym IS NOT DISTINCT FROM ym.ym) AS lines,
    (SELECT NULLIF(COUNT(DISTINCT ck), 0) FROM s WHERE s.ym IS NOT DISTINCT FROM ym.ym) AS active,
    (SELECT COUNT(DISTINCT ck) + MAX(CASE WHEN ck IS NULL THEN 1 ELSE 0 END)
       FROM s WHERE s.ym IS NOT DISTINCT FROM ym.ym) AS keys
  FROM ym
)
SELECT m.ym, m.lines, m.active, NULLIF((SELECT n FROM allc) - COALESCE(m.keys, 0), 0) AS inactive
FROM m
WHERE COALESCE(m.lines, m.active, NULLIF((SELECT n FROM allc) - COALESCE(m.keys, 0), 0)) IS NOT NULL
ORDER BY m.ym NULLS FIRST
