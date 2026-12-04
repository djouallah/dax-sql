-- Buyers per fiscal year, the previous and next fiscal year's buyers, and the year's first and last date in the date table.
WITH fy AS (SELECT "Fiscal Year" AS fy, min(Date) AS fstart, max(Date) AS fend FROM "Date" GROUP BY ALL),
b AS (SELECT d."Fiscal Year" AS fy, count(DISTINCT s.CustomerKey) AS n FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY ALL),
r AS (
  SELECT fy.fy, b.n, bp.n AS pn, bn.n AS nn, fy.fstart::TIMESTAMP AS fs, fy.fend::TIMESTAMP AS fe
  FROM fy LEFT JOIN b ON b.fy = fy.fy LEFT JOIN b bp ON bp.fy = fy.fy - 1 LEFT JOIN b bn ON bn.fy = fy.fy + 1)
SELECT * FROM r ORDER BY fy
