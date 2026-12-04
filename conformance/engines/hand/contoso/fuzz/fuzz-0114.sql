-- Per name and color (the products, with the blank row): all sales, the return rate less the line value.
WITH p AS (SELECT DISTINCT Name, Color FROM Product UNION ALL SELECT NULL, NULL),
     r AS (SELECT p.Name, p.Color,
             (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product x ON x.ProductKey = r.ProductKey WHERE x.Name = p.Name AND x.Color = p.Color) AS ret,
             (SELECT sum(s.Qty) FROM Sales s JOIN Product x ON x.ProductKey = s.ProductKey WHERE x.Name = p.Name AND x.Color = p.Color) AS qty,
             (SELECT sum(s.Qty * x.Price) FROM Sales s JOIN Product x ON x.ProductKey = s.ProductKey WHERE x.Name = p.Name AND x.Color = p.Color) AS lv
           FROM p)
SELECT Name, Color, (SELECT sum(Amount) FROM Sales) AS m0,
  CASE WHEN ret IS NULL AND lv IS NULL THEN NULL
       ELSE coalesce(CASE WHEN qty <> 0 THEN ret / qty END, 0) - coalesce(lv, 0) END AS m1
FROM r
