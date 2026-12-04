-- Per color (blank row included): 0 when it has no sales in quarters 3-4, else the years with more
-- than one quarter of quantity over 1 (blank when none); the rank among cities of the rank among
-- months of the year to date.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
months AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL),
f AS (SELECT p.Color, c.City, d.*, s.Qty, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
      JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s.OrderDate),
-- the last date of a month (all years) and of all dates
ends AS (SELECT m."Month", (SELECT max("Date") FROM "Date" d WHERE d."Month" = m."Month") AS e FROM months m),
lastall AS (SELECT max("Date") AS e FROM "Date"),
-- year to date per color, city (NULL city key = all cities when whole) and month (whole = no month)
ytd AS (
  SELECT k.Color, c.City, cw.whole AS cwhole, m."Month", mw.whole AS mwhole,
    (SELECT sum(f.Amount) FROM f WHERE f.Color IS NOT DISTINCT FROM k.Color AND (cw.whole OR f.City IS NOT DISTINCT FROM c.City)
       AND f."Date" BETWEEN date_trunc('year', x.e) AND x.e) AS v
  FROM colors k, cities c, (VALUES (false), (true)) cw(whole), months m, (VALUES (false), (true)) mw(whole),
       LATERAL (SELECT CASE WHEN mw.whole THEN (SELECT e FROM lastall) ELSE (SELECT e FROM ends WHERE ends."Month" IS NOT DISTINCT FROM m."Month") END AS e) x
  WHERE (NOT cw.whole OR c.City IS NULL) AND (NOT mw.whole OR m."Month" IS NULL)),
inner_rank AS (
  SELECT o.Color, o.City, o.cwhole,
    1 + (SELECT count(*) FROM ytd i WHERE i.Color IS NOT DISTINCT FROM o.Color AND i.City IS NOT DISTINCT FROM o.City AND i.cwhole = o.cwhole
           AND NOT i.mwhole AND coalesce(i.v, 0) > coalesce(o.v, 0)) AS rk
  FROM ytd o WHERE o.mwhole),
m1 AS (
  SELECT o.Color, 1 + (SELECT count(*) FROM inner_rank i WHERE i.Color IS NOT DISTINCT FROM o.Color AND NOT i.cwhole AND i.rk > o.rk) AS m1
  FROM inner_rank o WHERE o.cwhole),
m0 AS (
  SELECT k.Color,
    CASE WHEN (SELECT min(Amount) FROM f WHERE f.Color = k.Color AND f.Quarter IN (3, 4)) IS NULL THEN 0
    ELSE (SELECT NULLIF(count(*), 0) FROM (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL) y
          WHERE (SELECT count(*) FROM (SELECT f.Quarter FROM f WHERE f.Color = k.Color AND f."Year" = y."Year"
                 GROUP BY f.Quarter HAVING sum(f.Qty) > 1)) > 1) END AS m0
  FROM colors k)
SELECT m0.Color, m0.m0, m1.m1 FROM m0 JOIN m1 ON m1.Color IS NOT DISTINCT FROM m0.Color
WHERE m0.m0 IS NOT NULL OR m1.m1 IS NOT NULL
