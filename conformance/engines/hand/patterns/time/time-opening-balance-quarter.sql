-- By year and quarter: stock on the day before the quarter (none for the first), and stock at the
-- end of the quarter's last month.
WITH qs AS (SELECT Year AS y, Quarter AS q, min("Date") AS first, max("Date") AS last FROM "Date" GROUP BY 1, 2),
inv AS (SELECT "Date" AS dt, sum("On Hand") AS q FROM Inventory GROUP BY 1),
g AS (SELECT qs.y, qs.q,
  (SELECT inv.q FROM inv WHERE inv.dt = qs.first - 1 AND inv.dt IN (SELECT "Date" FROM "Date")) AS opening,
  (SELECT inv.q FROM inv WHERE inv.dt = qs.last) AS closing
  FROM qs)
SELECT * FROM g WHERE opening IS NOT NULL OR closing IS NOT NULL ORDER BY y, q
