-- Per fiscal year (ending 6/30) and band: the fiscal year's last date in the table, the previous fiscal
-- year's sales, and customers banded by their previous fiscal year's sales.
WITH fy AS (SELECT "Fiscal Year" AS fy, max(Date) AS fend FROM "Date" GROUP BY ALL),
cs AS (SELECT d."Fiscal Year" + 1 AS fy, s.CustomerKey, sum(s.Quantity * s."Net Price") AS s
       FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY ALL)
SELECT fy.fy, g.Segment, fy.fend,
       (SELECT sum(s) FROM cs WHERE cs.fy = fy.fy),
       (SELECT nullif(count(*), 0) FROM cs WHERE cs.fy = fy.fy AND cs.s >= g."Min Sales" AND cs.s < g."Max Sales")
FROM fy, Segments g ORDER BY fy.fy, g.Segment
