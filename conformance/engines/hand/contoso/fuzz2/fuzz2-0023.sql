-- Prices 800 and 60, months but May (blank month kept). Per city (blank row included): the months
-- whose returns * 2 + the largest return in the filters exceed 1; red sales under the price filter
-- (blank) so 0; the quantity.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
months AS (SELECT DISTINCT "Month" FROM "Date" WHERE "Month" <> 5 UNION ALL SELECT NULL),
ret AS (SELECT d."Month", x.ReturnQty FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Date"
        WHERE p.Price IN (800, 60) AND d."Month" <> 5),
mx AS (SELECT max(ReturnQty) AS mx FROM ret),
m0 AS (SELECT NULLIF(count(*), 0) AS n FROM months m, mx
       WHERE CASE WHEN (SELECT sum(ReturnQty) FROM ret WHERE ret."Month" = m."Month") IS NULL AND mx.mx IS NULL THEN NULL
             ELSE coalesce((SELECT sum(ReturnQty) FROM ret WHERE ret."Month" = m."Month"), 0) * 2 + coalesce(mx.mx, 0) END > 1),
sl AS (SELECT c.City, p.Color, s.Qty, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey
       JOIN "Date" d ON d."Date" = s.OrderDate WHERE p.Price IN (800, 60) AND d."Month" <> 5),
r AS (
  SELECT c.City, (SELECT n FROM m0) AS m0,
    coalesce(CASE WHEN (SELECT sum(Qty) FROM sl WHERE sl.City = c.City) <> 0
      THEN (SELECT sum(Amount) FROM sl WHERE sl.City = c.City AND sl.Color = 'Red') / (SELECT sum(Qty) FROM sl WHERE sl.City = c.City) END, 0) AS m1,
    (SELECT sum(Qty) FROM sl WHERE sl.City = c.City) AS m2
  FROM cities c)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
