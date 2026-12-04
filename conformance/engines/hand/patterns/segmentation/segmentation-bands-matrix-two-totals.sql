-- Band by year, with totals on both: a customer's sales are over the year in context (all time at the year
-- total), and a band total takes any band.
WITH y AS (SELECT DISTINCT Year, false AS ty FROM "Date" UNION ALL SELECT NULL, true),
b AS (SELECT Segment, false AS tb, "Min Sales" AS lo, "Max Sales" AS hi FROM Segments
      UNION ALL SELECT NULL, true, NULL, NULL),
cs AS (SELECT y.Year, y.ty, s.CustomerKey, sum(s.Quantity * s."Net Price") AS s
       FROM y JOIN "Date" d ON y.ty OR d.Year = y.Year JOIN Sales s ON s."Order Date" = d.Date GROUP BY ALL),
r AS (SELECT b.Segment, b.tb, cs.Year, cs.ty, count(*) AS n, sum(cs.s) AS s
      FROM b JOIN cs ON EXISTS (SELECT 1 FROM Segments g WHERE (b.tb OR g.Segment = b.Segment)
                                AND cs.s >= g."Min Sales" AND cs.s < g."Max Sales")
      GROUP BY ALL)
SELECT Segment, Year, tb, ty, n, s FROM r ORDER BY tb, Segment, ty, Year
