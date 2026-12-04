-- By year and quarter: sales by order date, and by delivery date.
WITH qs AS (SELECT DISTINCT Year AS y, Quarter AS q FROM "Date"),
amt AS (SELECT s."Order Date" AS o, s."Delivery Date" AS dl, s.Quantity * s."Net Price" AS a FROM Sales s),
g AS (SELECT qs.y, qs.q,
  (SELECT sum(a) FROM amt WHERE year(o) = qs.y AND quarter(o) = qs.q) AS byo,
  (SELECT sum(a) FROM amt WHERE year(dl) = qs.y AND quarter(dl) = qs.q) AS byd
  FROM qs)
SELECT * FROM g WHERE byo IS NOT NULL OR byd IS NOT NULL ORDER BY y, q
