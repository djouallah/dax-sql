-- Per (month, product, day name); C = the dates of the month and day name (every year).
-- m0: MAX of CLOSINGBALANCEYEAR(June 30) (on hand at the last Date-table date of the fiscal year of
--     C's last date) and Sales ISO YTD at SAMEPERIODLASTYEAR(C) (sales of the ISO year of its last
--     date up to it; Currency <> "zz-none" keeps every currency).
-- m1: the countries with sales in the cell times the cell's largest quantity (SUMX, no transition).
-- m2: Sales Moving Avg 3M at C's last date: the average over the 3 months' YearMonths of non-blank sales
--     (from a month's last day, 3 months back is that month's last day).
WITH c AS (SELECT Month, "Day Name" AS dn, Date FROM "Date"),
cm AS (SELECT Month, dn, max(Date) AS dmax FROM c GROUP BY ALL),
sh AS (SELECT c.Month, c.dn, max(d.Date) AS d FROM c JOIN "Date" d ON d.Date = c.Date - INTERVAL 1 YEAR GROUP BY ALL),
iso AS (SELECT sh.Month, sh.dn, sh.d, dd."ISO Year" AS y FROM sh JOIN "Date" dd ON dd.Date = sh.d),
fe AS (SELECT Month, dn, make_date(CASE WHEN month(dmax) <= 6 THEN year(dmax) ELSE year(dmax) + 1 END, 6, 30) AS fyend FROM cm),
fy AS (SELECT Month, dn, (SELECT max(Date) FROM "Date" WHERE Date <= fyend AND Date > fyend - INTERVAL 1 YEAR) AS eoy FROM fe),
sp AS (SELECT s.ProductKey, s."Order Date" AS od, s.Quantity, s.CustomerKey, d."ISO Year" AS iy, d.YearMonth, d.Month, d."Day Name" AS dn,
              s.Quantity * s."Net Price" AS a FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"),
grid AS (SELECT cm.Month, cm.dn, cm.dmax, p.ProductKey, p.Product FROM cm CROSS JOIN Product p),
calc AS (SELECT g.Month, g.Product, g.dn,
  (SELECT sum(i."On Hand") FROM Inventory i WHERE i.ProductKey = g.ProductKey AND i.Date = fy.eoy) AS closing,
  (SELECT sum(a) FROM sp WHERE sp.ProductKey = g.ProductKey AND sp.iy = iso.y AND sp.od <= iso.d) AS isoytd,
  (SELECT count(DISTINCT cu.Country) * max(sp.Quantity) FROM sp JOIN Customer cu ON cu.CustomerKey = sp.CustomerKey
     WHERE sp.ProductKey = g.ProductKey AND sp.Month = g.Month AND sp.dn = g.dn) AS m1,
  (SELECT avg(a) FROM (SELECT YearMonth, sum(a) AS a FROM sp WHERE sp.ProductKey = g.ProductKey
     AND sp.od > CASE WHEN g.dmax = last_day(g.dmax) THEN last_day(g.dmax - INTERVAL 3 MONTH) ELSE g.dmax - INTERVAL 3 MONTH END
     AND sp.od <= g.dmax GROUP BY 1)) AS m2
  FROM grid g LEFT JOIN fy ON fy.Month = g.Month AND fy.dn = g.dn LEFT JOIN iso ON iso.Month = g.Month AND iso.dn = g.dn),
r AS (SELECT Month, Product, dn,
  CASE WHEN closing IS NULL THEN isoytd WHEN isoytd IS NULL THEN closing ELSE greatest(closing, isoytd) END AS m0, m1, m2 FROM calc)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
