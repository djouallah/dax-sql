-- SUMMARIZE(Sales, Country[Country], CALCULATE(MIN(Discount), PARALLELPERIOD(Date, -1, QUARTER))):
-- the countries of Sales' stores (an unmatched store: blank); every date shifted back a quarter,
-- whole quarters: the first date to the day before the last date's quarter, less a quarter.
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
pp AS (
  SELECT (date_trunc('quarter', min("Date")) - INTERVAL 3 MONTH)::DATE AS p0,
         (date_trunc('quarter', max("Date")) - INTERVAL 1 DAY)::DATE AS p1 FROM "Date"
),
g AS (SELECT DISTINCT Country FROM s)
SELECT g.Country, (SELECT min(Discount) FROM s, pp WHERE s.Country IS NOT DISTINCT FROM g.Country AND s.dk BETWEEN pp.p0 AND pp.p1)
FROM g
