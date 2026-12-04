-- Groups (Color, Quarter) of Inventory. SUMMARIZE's group filters the table's rows (the products
-- with snapshots of the color in the quarter), so Color <> "Silver" adds to it rather than
-- replacing it (Silver: BLANK, 0), and ALL('Date') leaves the products: [Sales Fiscal YTD Manual] = sales of the quarter's last fiscal
-- year up to the quarter's last date. Less [Inventory Avg Month End] of the color and quarter: each
-- month's on hand at its last date, averaged over the quarter's months (BLANK ones skipped).
WITH grp AS (SELECT DISTINCT p.Color, d.Quarter FROM Inventory i JOIN Product p USING (ProductKey) JOIN "Date" d ON d."Date" = i."Date"),
     q AS (SELECT Quarter, max("Fiscal Year") AS fy, max("Date") AS lastd FROM "Date" GROUP BY ALL),
     fytd AS (SELECT grp.Color, q.Quarter,
                (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN Product p USING (ProductKey) JOIN "Date" d ON d."Date" = s."Order Date"
                 WHERE p.ProductKey IN (SELECT i.ProductKey FROM Inventory i JOIN Product ip USING (ProductKey) JOIN "Date" id ON id."Date" = i."Date"
                                        WHERE ip.Color = grp.Color AND id.Quarter = grp.Quarter)
                   AND p.Color IS DISTINCT FROM 'Silver' AND d."Fiscal Year" = q.fy AND d."Date" <= q.lastd) AS v
              FROM grp JOIN q USING (Quarter)),
     months AS (SELECT Quarter, YearMonth, max("Date") AS lastd FROM "Date" GROUP BY ALL),
     inv AS (SELECT grp.Color, grp.Quarter,
               (SELECT avg(mv) FROM (
                  SELECT (SELECT sum(i."On Hand") FROM Inventory i JOIN Product p USING (ProductKey)
                          WHERE p.Color = grp.Color AND i."Date" = m.lastd) AS mv
                  FROM months m WHERE m.Quarter = grp.Quarter)) AS v
             FROM grp)
SELECT inv.Color, inv.Quarter, coalesce(f.v, 0) - coalesce(inv.v, 0)
FROM inv JOIN fytd f USING (Color, Quarter)
