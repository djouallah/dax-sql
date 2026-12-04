-- every region (and blank row) x every store (and blank row). TOTALYTD with no date filter: the
-- last date's year. VALUES('Customer'[City]) is cross-filtered by Sales (both directions) on the
-- order date; [Shipped Amount] per city on the ship date. Unmatched keys go to the blank rows.
WITH ytd AS (SELECT make_date(year(max("Date")), 1, 1) AS lo, max("Date") AS hi FROM "Date"),
b AS (
  SELECT st.Store, r.Region, c.City, s."Order Date" AS od, s."Ship Date" AS sd, s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = co.RegionKey
  LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
),
rg AS (SELECT DISTINCT Region FROM Region UNION SELECT NULL),
sto AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
cities AS (
  SELECT DISTINCT b.Region, b.Store, b.City FROM b, ytd WHERE b.od BETWEEN ytd.lo AND ytd.hi
),
shipped AS (
  SELECT ci.Region, ci.Store, ci.City,
    (SELECT sum(b.amt) FROM b, ytd WHERE b.Region IS NOT DISTINCT FROM ci.Region AND b.Store IS NOT DISTINCT FROM ci.Store
       AND b.City IS NOT DISTINCT FROM ci.City AND b.sd BETWEEN ytd.lo AND ytd.hi) AS amt
  FROM cities ci
)
SELECT rg.Region, sto.Store,
  (SELECT nullif(count(*), 0) FROM shipped sh WHERE sh.Region IS NOT DISTINCT FROM rg.Region
     AND sh.Store IS NOT DISTINCT FROM sto.Store AND coalesce(sh.amt, 0) > 1000)
FROM rg, sto
