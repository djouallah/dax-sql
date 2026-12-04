-- Per customer, color and quarter (each with its blank row): the quantity over the average quantity
-- (the rows' count) less, there being more than one category (Product does not reach Category), the
-- color's products; the color's smallest return of the quarter (Customer does not reach Returns), twice.
WITH custs AS (SELECT CustomerKey, Customer FROM Customer UNION ALL SELECT NULL, NULL),
     colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
     qs AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
     r AS (
  SELECT u.Customer, k.Color, q.Quarter,
    (SELECT CASE WHEN avg(s.Qty) <> 0 THEN sum(s.Qty) / avg(s.Qty) END FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
       JOIN "Date" d ON d."Date" = s.OrderDate WHERE s.CustomerKey = u.CustomerKey AND p.Color = k.Color AND d.Quarter = q.Quarter) AS a,
    CASE WHEN (SELECT count(DISTINCT Category) FROM Category) > 1
         THEN (SELECT NULLIF(count(*), 0) FROM Product p WHERE p.Color = k.Color)
         ELSE (SELECT min(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
                 JOIN "Date" d ON d."Date" = s.OrderDate WHERE s.CustomerKey = u.CustomerKey AND p.Color = k.Color AND d.Quarter = q.Quarter) END AS b,
    (SELECT min(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey JOIN "Date" d ON d."Date" = r."Date"
      WHERE p.Color = k.Color AND d.Quarter = q.Quarter) AS m1
  FROM custs u, colors k, qs q),
     t AS (SELECT Customer, Color, Quarter, CASE WHEN a IS NULL AND b IS NULL THEN NULL ELSE coalesce(a, 0) - coalesce(b, 0) END AS m0, m1 FROM r)
SELECT Customer, Color, Quarter, m0, m1, m1 FROM t WHERE m0 IS NOT NULL OR m1 IS NOT NULL
