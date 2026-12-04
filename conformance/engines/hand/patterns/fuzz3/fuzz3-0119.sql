-- The years of the inventory rows. SUMMARIZE evaluates the measures under the group's inventory
-- rows (each row's date and product together).
-- m0: no category in scope: blank. m1: the cost of the sales whose order date and product are those
-- of one of the year's inventory rows.
WITH i AS (SELECT d.Year, i.* FROM Inventory i JOIN "Date" d USING ("Date")),
     y AS (SELECT DISTINCT Year FROM i)
SELECT y.Year, NULL::BIGINT,
  (SELECT sum(s.Quantity * s."Unit Cost") FROM Sales s
   WHERE EXISTS (SELECT 1 FROM i WHERE i.Year = y.Year AND i."Date" = s."Order Date" AND i.ProductKey = s.ProductKey))
FROM y
