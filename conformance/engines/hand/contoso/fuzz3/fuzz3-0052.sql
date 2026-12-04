-- Per Time Calc item and customer: [Red Sales Kept] of non-Bikes, the item applied to it.
WITH custs AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
s AS (SELECT s.*, p.Color, c.Customer, d."Year" FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category k ON k.CategoryKey = p.CategoryKey AND k.Category <> 'Bikes'
      LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s.OrderDate),
ly AS (SELECT year(max("Date")) AS y FROM "Date"),
v AS (SELECT cu.Customer,
  (SELECT sum(Amount) FROM s WHERE Color = 'Red' AND s.Customer IS NOT DISTINCT FROM cu.Customer) AS cur,
  (SELECT sum(Amount) FROM s WHERE Color = 'Red' AND s.Customer IS NOT DISTINCT FROM cu.Customer AND s."Year" = (SELECT y FROM ly)) AS ytd,
  (SELECT sum(Amount) FROM s WHERE Color = 'Red' AND s.Customer IS NOT DISTINCT FROM cu.Customer AND s."Year" = (SELECT y FROM ly) - 1) AS py,
  (SELECT sum(Amount) FROM s WHERE s.Customer IS NOT DISTINCT FROM cu.Customer) AS allamt
  FROM custs cu),
r AS (
  SELECT 'Current' AS tc, Customer, CAST(CAST(cur AS DOUBLE) AS VARIANT) AS m0 FROM v
  UNION ALL SELECT 'YTD', Customer, CAST(CAST(ytd AS DOUBLE) AS VARIANT) FROM v
  UNION ALL SELECT 'PY', Customer, CAST(CAST(py AS DOUBLE) AS VARIANT) FROM v
  UNION ALL SELECT 'YOY', Customer, CAST(CASE WHEN cur IS NULL AND py IS NULL THEN NULL ELSE CAST(coalesce(cur, 0) - coalesce(py, 0) AS DOUBLE) END AS VARIANT) FROM v
  UNION ALL SELECT 'Name', Customer, CAST('Red Sales Kept' AS VARIANT) FROM v
  UNION ALL SELECT 'Tenfold', Customer, CAST(CAST(allamt * 10 AS DOUBLE) AS VARIANT) FROM v)
SELECT * FROM r WHERE m0 IS NOT NULL AND m0::VARCHAR IS NOT NULL
