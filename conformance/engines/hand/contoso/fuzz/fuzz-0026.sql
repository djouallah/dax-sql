-- Per quarter: months of the quarter with red sales; orders over (quantity over red sales).
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
f AS (SELECT d.Quarter, d.Month, p.Color, s.Qty, s.Amount FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
      JOIN Product p ON p.ProductKey = s.ProductKey),
r AS (
  SELECT q.Quarter,
         nullif((SELECT count(*) FROM (SELECT DISTINCT Month FROM "Date" d WHERE d.Quarter = q.Quarter) m
                 WHERE (SELECT sum(Amount) FROM f WHERE f.Quarter = q.Quarter AND f.Month = m.Month AND f.Color = 'Red') > 0), 0) AS m0,
         round((SELECT count(*) FROM f WHERE f.Quarter = q.Quarter), 2)
           / nullif((SELECT sum(Qty) FROM f WHERE f.Quarter = q.Quarter)
                    / nullif((SELECT sum(Amount) FROM f WHERE f.Quarter = q.Quarter AND f.Color = 'Red'), 0), 0) AS m1
  FROM q)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
