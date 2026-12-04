-- ADDCOLUMNS(VALUES(Date[Quarter]), CALCULATE(CALCULATE(IF(ISBLANK(MAX(Discount)), 0,
-- COUNTROWS(Store)), INDEX(1, ALL(Store[Store]), ORDERBY(Store, DESC))), TREATAS({"Blue"}, Color))):
-- the quarter, Blue products and the last store by name: 0 without a sale, else the stores of that name.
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
q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
top AS (SELECT Store FROM Store ORDER BY lower(Store) DESC LIMIT 1)
SELECT q.Quarter,
  CASE WHEN (SELECT max(Discount) FROM s WHERE s.Quarter IS NOT DISTINCT FROM q.Quarter AND s.Color = 'Blue' AND s.Store = (SELECT Store FROM top)) IS NULL
       THEN 0 ELSE (SELECT count(*) FROM Store WHERE Store = (SELECT Store FROM top)) END
FROM q
