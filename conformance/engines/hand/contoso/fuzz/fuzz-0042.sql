-- Year and month, products but Jersey priced 20: returns over quantity.
WITH g AS (SELECT DISTINCT Year, Month FROM "Date" UNION SELECT NULL, NULL),
p AS (SELECT ProductKey FROM Product WHERE Name <> 'Jersey' AND Price IN (20, -1)),
r AS (
  SELECT g.Year, g.Month,
         (SELECT sum(x.ReturnQty) FROM Returns x JOIN "Date" d ON d."Date" = x."Date"
          WHERE d.Year = g.Year AND d.Month = g.Month AND x.ProductKey IN (SELECT ProductKey FROM p))
         / nullif((SELECT sum(s.Qty) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
                   WHERE d.Year = g.Year AND d.Month = g.Month AND s.ProductKey IN (SELECT ProductKey FROM p)), 0) AS m0
  FROM g)
SELECT * FROM r WHERE m0 IS NOT NULL
