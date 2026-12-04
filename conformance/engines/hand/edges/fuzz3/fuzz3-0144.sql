-- SUMMARIZECOLUMNS(Region, Format, Store, [Share In Scope], MAX(Discount)): nothing of Product is in
-- scope, so Share In Scope is 1 everywhere: every region x format x store (each with its blank row).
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
g AS (
  SELECT r.Region, f.Format, so.Store
  FROM (SELECT DISTINCT Region FROM Region UNION SELECT NULL) r,
       (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL) f,
       (SELECT DISTINCT Store FROM Store UNION SELECT NULL) so
)
SELECT g.Region, g.Format, g.Store, 1 AS m0,
  (SELECT max(Discount) FROM s WHERE s.Region IS NOT DISTINCT FROM g.Region AND s.Format IS NOT DISTINCT FROM g.Format
     AND s.Store IS NOT DISTINCT FROM g.Store) AS m1
FROM g
