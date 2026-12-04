-- Per name (with the blank row): its quantity, its average return (0 when none), its sales in the
-- year before the last (the dates shifted back a year, kept in the Date table).
WITH n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL)
SELECT n.Name,
  (SELECT sum(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name IS NOT DISTINCT FROM n.Name) AS m0,
  coalesce((SELECT avg(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey WHERE p.Name IS NOT DISTINCT FROM n.Name), 0) AS m1,
  abs((SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
        WHERE p.Name IS NOT DISTINCT FROM n.Name
          AND s.OrderDate IN (SELECT "Date" FROM "Date" WHERE "Date" + INTERVAL 1 YEAR IN (SELECT "Date" FROM "Date"))
          AND s.OrderDate IN (SELECT CAST("Date" - INTERVAL 1 YEAR AS DATE) FROM "Date"))) AS m2
FROM n
