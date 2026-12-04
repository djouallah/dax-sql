-- Per quarter (Date's blank row included), no customer selected: |[Red Sales Kept]| when [Avg Price] > 1 and there are
-- orders, else |MIN(Returns[ReturnQty])|; m1 the distinct prices.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
r AS (SELECT q.Quarter,
  CASE WHEN (SELECT avg(Price) FROM Product) > 1
        AND EXISTS (SELECT 1 FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Quarter IS NOT DISTINCT FROM q.Quarter)
       THEN abs((SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate JOIN Product p ON p.ProductKey = s.ProductKey
                 WHERE d.Quarter IS NOT DISTINCT FROM q.Quarter AND p.Color = 'Red'))
       ELSE abs((SELECT min(x.ReturnQty) FROM Returns x JOIN "Date" d ON d."Date" = x."Date" WHERE d.Quarter IS NOT DISTINCT FROM q.Quarter)) END AS m0,
  (SELECT count(DISTINCT Price) FROM Product) AS m1
  FROM q)
SELECT * FROM r
