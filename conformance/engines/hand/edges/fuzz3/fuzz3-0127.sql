-- SUMMARIZECOLUMNS(Product[Product], Product[Brand], COALESCE(COUNTROWS(Store), 0),
-- CALCULATE(MIN(Quantity), INDEX(2, ALL(Weekend), ORDERBY(Weekend, DESC)))): every (product, brand)
-- pair of Product and its blank row (m0 is never blank); Product does not reach Store; the second
-- weekend value descending (TRUE, FALSE, blank).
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
g AS (SELECT DISTINCT Product, Brand FROM Product UNION SELECT NULL, NULL),
w AS (SELECT Weekend FROM (SELECT DISTINCT Weekend FROM "Date" UNION ALL SELECT NULL) ORDER BY Weekend DESC NULLS LAST LIMIT 1 OFFSET 1)
SELECT g.Product, g.Brand, (SELECT count(*) FROM Store),
  (SELECT min(Quantity) FROM s WHERE s.Product IS NOT DISTINCT FROM g.Product AND s.Brand IS NOT DISTINCT FROM g.Brand
     AND s.Weekend IS NOT DISTINCT FROM (SELECT Weekend FROM w))
FROM g
