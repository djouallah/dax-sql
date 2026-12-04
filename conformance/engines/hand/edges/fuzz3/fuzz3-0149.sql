-- SUMMARIZECOLUMNS(Adjust[Adjust], Country[Country], [Total Weight]): the items on Total Weight with
-- no Date filter: PY the dates a year back (within the calendar), YTD the calendar's last year;
-- Shipped (no date filter) and Per Customer (not among its measures) as Current.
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
ld AS (SELECT max("Date") AS d FROM "Date"),
py AS (SELECT p."Date" AS pd FROM "Date" d JOIN "Date" p ON p."Date" = (d."Date" - INTERVAL 1 YEAR)::DATE),
items AS (SELECT * FROM (VALUES ('Current'), ('PY'), ('YTD'), ('Shipped'), ('Per Customer')) v(Adjust)),
c AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL),
m AS (
  SELECT i.Adjust, c.Country,
    CASE i.Adjust
      WHEN 'PY' THEN (SELECT sum(wt) FROM s WHERE s.Country IS NOT DISTINCT FROM c.Country AND s.dk IN (SELECT pd FROM py))
      WHEN 'YTD' THEN (SELECT sum(wt) FROM s, ld WHERE s.Country IS NOT DISTINCT FROM c.Country AND s.dk BETWEEN date_trunc('year', ld.d) AND ld.d)
      ELSE (SELECT sum(wt) FROM s WHERE s.Country IS NOT DISTINCT FROM c.Country) END AS m0
  FROM items i, c
)
SELECT * FROM m WHERE m0 IS NOT NULL
