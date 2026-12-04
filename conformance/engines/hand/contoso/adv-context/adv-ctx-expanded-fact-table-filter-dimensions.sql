-- Returns as a filter: its expanded rows (the return, its product, its date, its category).
WITH r AS (SELECT r."Date", r.ProductKey, p.CategoryKey FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey)
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM Product WHERE ProductKey IN (SELECT ProductKey FROM r)),
  (SELECT NULLIF(COUNT(*), 0) FROM "Date" WHERE "Date" IN (SELECT "Date" FROM r)),
  (SELECT NULLIF(COUNT(*), 0) FROM Category WHERE CategoryKey IN (SELECT CategoryKey FROM r)),
  (SELECT NULLIF(COUNT(*), 0) FROM Customer WHERE CustomerKey IN (SELECT CustomerKey FROM Sales)),
  (SELECT SUM(s.Amount) FROM Sales s WHERE (s.OrderDate, s.ProductKey) IN (SELECT ("Date", ProductKey) FROM r))
