-- TOPN(3, ADDCOLUMNS(VALUES(StoreProfile[Format]), m0), [m0], DESC, Format, ASC). The measures see
-- the format (context transition): SWITCH(Sales Amount > 0: Share In Scope = 1 (nothing in scope);
-- Total Weight < 10: Sales YTD (the calendar's last year); else Total Weight) > 1, or Customers No
-- Blank / Margin % not both blank -> DISTINCTCOUNT(Store[Store]) of all stores (no transition);
-- else Big Customers in the last year: customers (Sales reaches Customer) whose sales > 1000.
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
ly AS (SELECT max(Year) AS y FROM "Date"),
f AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
a AS (
  SELECT f.Format,
    (SELECT sum(amt) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format) AS amt,
    (SELECT sum(cost) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format) AS cost,
    (SELECT sum(wt) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format) AS wt,
    (SELECT count(DISTINCT CustomerKey) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format) AS cnb,
    (SELECT sum(amt) FROM s, ld WHERE s.Format IS NOT DISTINCT FROM f.Format AND s.dk BETWEEN date_trunc('year', ld.d) AND ld.d) AS ytd,
    (SELECT count(*) FROM (SELECT ck FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format AND s.Year = (SELECT y FROM ly)
       GROUP BY ck HAVING sum(amt) > 1000)) AS big
  FROM f
),
b AS (
  SELECT Format, amt, wt, ytd, cnb, big,
    CASE WHEN amt IS NULL AND cost IS NULL THEN NULL ELSE coalesce(amt, 0) - coalesce(cost, 0) END AS margin
  FROM a
),
m AS (
  SELECT Format,
    CASE WHEN coalesce(CASE WHEN coalesce(amt, 0) > 0 THEN 1 WHEN coalesce(wt, 0) < 10 THEN ytd ELSE wt END, 0) > 1
           OR cnb > 0 OR (amt <> 0 AND margin IS NOT NULL)
         THEN (SELECT count(DISTINCT Store) FROM Store) ELSE nullif(big, 0) END AS m0
  FROM b
),
r AS (SELECT *, row_number() OVER (ORDER BY m0 DESC NULLS LAST, lower(Format) ASC NULLS FIRST) AS rn FROM m)
SELECT Format, m0 FROM r WHERE rn <= 3
