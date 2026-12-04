-- One row: red sales; the month before the first date has no returns, so 0; the quarters (with the
-- Date blank row) with a return rate above 0.
WITH qs AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
     firstday AS (SELECT min("Date") AS d FROM "Date"),
     prevret AS (SELECT count(*) AS n FROM Returns r JOIN "Date" d ON d."Date" = r."Date", firstday f
                 WHERE d."Date" >= date_trunc('month', f.d) - INTERVAL 1 MONTH AND d."Date" < date_trunc('month', f.d))
SELECT
  (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red'),
  CASE WHEN (SELECT n FROM prevret) = 0 THEN 0
       ELSE (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Quarter > 3 AND d."Year" <> 2024) END,
  (SELECT NULLIF(count(*), 0) FROM qs q
    WHERE (SELECT CASE WHEN sum(s.Qty) <> 0 THEN (SELECT sum(r.ReturnQty) FROM Returns r JOIN "Date" d ON d."Date" = r."Date" WHERE d.Quarter = q.Quarter) / sum(s.Qty) END
           FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Quarter = q.Quarter) > 0)
