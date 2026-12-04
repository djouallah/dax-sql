-- SUMMARIZECOLUMNS(m0, m1, m2), one row. m0: no customer in "zz-none", so no Sales: blank. m1: Sales
-- YTD (the calendar's last year). m2: 0 when Sales YoY % is blank (no sales a year back, or 0),
-- else AVERAGE(Unit Price).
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
z AS (SELECT * FROM s WHERE Brand = 'Ünïcorn' AND City = 'zz-none'),
v AS (
  SELECT
    greatest((SELECT sum(amt) FROM z, ld WHERE z.dk BETWEEN date_trunc('year', ld.d) AND ld.d), (SELECT nullif(count(*), 0) FROM z)) AS m0,
    (SELECT sum(amt) FROM s, ld WHERE s.dk BETWEEN date_trunc('year', ld.d) AND ld.d) AS m1,
    (SELECT sum(amt) FROM s) AS cur,
    (SELECT sum(amt) FROM s WHERE s.dk IN (SELECT pd FROM py)) AS pya,
    (SELECT avg("Unit Price") FROM s) AS ap
),
m AS (SELECT m0, m1, CASE WHEN pya IS NULL OR pya = 0 THEN 0 ELSE coalesce(ap, 0) END AS m2 FROM v)
SELECT * FROM m WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
