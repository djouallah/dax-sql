-- Cities but Rome. Per product name and year (blank rows included): the largest return over the
-- returns; the average quantity of sales ordered between 2023-02-24 and 2024-08-30 (a filter on the
-- marked date table's Date replaces the year).
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
r AS (
  SELECT n.Name, y."Year",
    (SELECT CASE WHEN sum(x.ReturnQty) <> 0 THEN max(x.ReturnQty) / sum(x.ReturnQty) END FROM Returns x
       JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Date" WHERE p.Name = n.Name AND d."Year" = y."Year") AS m0,
    (SELECT avg(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey
       WHERE p.Name = n.Name AND c.City IS DISTINCT FROM 'Rome' AND s.OrderDate BETWEEN DATE '2023-02-24' AND DATE '2024-08-30') AS m1
  FROM names n, years y)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
