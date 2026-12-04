-- By year and quarter: the whole previous year's sales, and the same quarter a year before.
WITH qs AS (SELECT DISTINCT Year AS y, Quarter AS q FROM "Date"),
amt AS (SELECT year(s."Order Date") AS y, quarter(s."Order Date") AS q, s.Quantity * s."Net Price" AS a FROM Sales s),
g AS (SELECT qs.y, qs.q,
  (SELECT sum(a) FROM amt WHERE amt.y = qs.y - 1) AS ppy,
  (SELECT sum(a) FROM amt WHERE amt.y = qs.y - 1 AND amt.q = qs.q) AS sply
  FROM qs)
SELECT * FROM g WHERE ppy IS NOT NULL OR sply IS NOT NULL ORDER BY y, q
