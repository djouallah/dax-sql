-- SUMMARIZECOLUMNS(Product[Brand], DIVIDE(DISTINCTCOUNT(Date[Weekend]), AVERAGE(Quantity))): Brand
-- does not reach Date; the average quantity of the brand's sales; blank (or 0) drops the row.
WITH s AS (
  SELECT x.*, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost, x.Quantity * p.Weight AS wt,
    c.CustomerKey AS ck, p.Product, p.Brand, p.Color, c.Segment, c.City, st.Store, sp.Format, co.Country, r.Region,
    d."Date" AS dk, d.Year, d.Quarter, d.Month, d.Weekend
  FROM Sales x
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = co.RegionKey
  LEFT JOIN "Date" d ON d."Date" = x."Order Date"
),
b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
m AS (SELECT b.Brand, (SELECT count(DISTINCT Weekend) FROM "Date") AS dc,
        (SELECT avg(Quantity) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS a FROM b)
SELECT Brand, dc / a FROM m WHERE a IS NOT NULL AND a <> 0
