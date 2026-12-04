-- ADDCOLUMNS(VALUES(StoreProfile[Format]), IF(AND(..., NOT(ISBLANK(IF(HASONEVALUE(Customer[Segment]),
-- [Total Quantity])))), ..., [Total Weight])): outside CALCULATE nothing filters Customer, so
-- HASONEVALUE(Segment) is false, the AND false, and m0 the format's Total Weight.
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
f AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
one AS (SELECT count(*) = 1 AS h FROM (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL))
SELECT f.Format,
  CASE WHEN (SELECT h FROM one) THEN error('not written') ELSE
    (SELECT sum(wt) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format) END
FROM f
