-- SUMMARIZECOLUMNS(Month, Country, Weekend, RANKX(ALL(Weekend), expr), MIN(Discount)): expr has no
-- measure nor CALCULATE, the same value on every row of ALL(Weekend): rank 1, never blank, so every
-- (month, weekend) pair of Date (and its blank row) x country (and its blank row).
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
  SELECT mo.Month, c.Country, mo.Weekend
  FROM (SELECT DISTINCT Month, Weekend FROM "Date" UNION SELECT NULL, NULL) mo, (SELECT DISTINCT Country FROM Country UNION SELECT NULL) c
)
SELECT g.Month, g.Country, g.Weekend, 1 AS m0,
  (SELECT min(Discount) FROM s WHERE s.Month IS NOT DISTINCT FROM g.Month AND s.Country IS NOT DISTINCT FROM g.Country
     AND s.Weekend IS NOT DISTINCT FROM g.Weekend) AS m1
FROM g
