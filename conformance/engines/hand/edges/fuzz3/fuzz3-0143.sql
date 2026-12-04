-- SUMMARIZECOLUMNS(StoreProfile[Format], Date[Weekend], Brand <> "Ünïcorn" (blank kept), [Sales PY]):
-- SAMEPERIODLASTYEAR of the weekend's dates replaces the Date filter: their dates a year back
-- (within the calendar).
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
w AS (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL),
py AS (
  SELECT DISTINCT d.Weekend, p."Date" AS pd FROM "Date" d JOIN "Date" p ON p."Date" = (d."Date" - INTERVAL 1 YEAR)::DATE
),
m AS (
  SELECT f.Format, w.Weekend,
    (SELECT sum(amt) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format AND (s.Brand IS NULL OR s.Brand <> 'Ünïcorn')
       AND s.dk IN (SELECT pd FROM py WHERE py.Weekend = w.Weekend)) AS m0
  FROM f, w
)
SELECT * FROM m WHERE m0 IS NOT NULL
