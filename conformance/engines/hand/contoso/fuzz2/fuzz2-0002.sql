-- Per month (the Date table's blank row included): its order count, the customers (Customer is not
-- reached by Date), the returns of products not red.
WITH months AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL),
r AS (
  SELECT m."Month",
    (SELECT NULLIF(count(*), 0) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Month" = m."Month") AS m0,
    (SELECT NULLIF(count(*), 0) FROM Customer) AS m1,
    (SELECT sum(x.ReturnQty) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Date"
      WHERE d."Month" = m."Month" AND coalesce(p.Color, '') <> 'Red') AS m2
  FROM months m)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
