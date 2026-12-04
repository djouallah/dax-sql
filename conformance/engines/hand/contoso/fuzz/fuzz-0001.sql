-- Per quarter (the blank row's included): the line value when the quarter holds one year; top 3.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
r AS (
  SELECT q.Quarter,
         CASE WHEN q.Quarter IS NULL OR (SELECT count(DISTINCT d.Year) FROM "Date" d WHERE d.Quarter = q.Quarter) = 1
              THEN (SELECT sum(s.Qty * p.Price) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
                    JOIN Product p ON p.ProductKey = s.ProductKey WHERE d.Quarter = q.Quarter) END AS m0
  FROM q)
SELECT Quarter, m0 FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 DESC) <= 3
