-- Customer by color (blank rows included). m0: under an empty date filter (quarter 1 and over 1)
-- products sold * 2 + the largest sale or 0, so 0. m1: 0 where the pair has no sales (this year's or
-- any), else the customer's red sales this year (a decimal) times the average return, to 4 places.
WITH c AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL),
k AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
yr AS (SELECT max("Date") AS last FROM "Date"),
f AS (SELECT cu.Customer, p.Color, d.Quarter, s.OrderDate, s.Amount, s.ProductKey FROM Sales s
      JOIN Customer cu ON cu.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
      JOIN "Date" d ON d."Date" = s.OrderDate),
r AS (
  SELECT c.Customer, k.Color,
         coalesce((SELECT count(DISTINCT ProductKey) FROM f WHERE f.Customer = c.Customer AND f.Color = k.Color
                   AND f.Quarter IN (1) AND f.Quarter > 1 HAVING sum(Amount) > 0) * 2, 0)
           + coalesce((SELECT max(Amount) FROM f WHERE f.Customer = c.Customer AND f.Color = k.Color
                       AND f.Quarter IN (1) AND f.Quarter > 1), 0) AS m0,
         (SELECT sum(Amount) FROM f, yr WHERE f.Customer = c.Customer AND f.Color = k.Color
          AND f.OrderDate BETWEEN date_trunc('year', yr.last) AND yr.last) AS ytd,
         (SELECT sum(Amount) FROM f WHERE f.Customer = c.Customer AND f.Color = k.Color) AS best,
         (SELECT sum(Amount) FROM f, yr WHERE f.Customer = c.Customer AND f.Color = 'Red'
          AND f.OrderDate BETWEEN date_trunc('year', yr.last) AND yr.last) AS redytd
  FROM c, k)
SELECT Customer, Color, m0,
       CASE WHEN ytd IS NULL AND best IS NULL THEN 0 ELSE round(redytd * (SELECT avg(ReturnQty) FROM Returns), 4) END
FROM r
