-- CALCULATETABLE(SUMMARIZECOLUMNS(Product[Brand], [Unshipped Lines], [Sales YTD]), Brand = Contoso):
-- lines with no ship date; sales from the start of the calendar's last year to its last date.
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
b AS (SELECT DISTINCT Brand FROM Product WHERE Brand = 'Contoso'),
m AS (
  SELECT b.Brand,
    nullif((SELECT count(*) FROM s WHERE s.Brand = b.Brand AND s."Ship Date" IS NULL), 0) AS m0,
    (SELECT sum(amt) FROM s, ld WHERE s.Brand = b.Brand AND s.dk BETWEEN date_trunc('year', ld.d) AND ld.d) AS m1
  FROM b
)
SELECT * FROM m WHERE m0 IS NOT NULL OR m1 IS NOT NULL
