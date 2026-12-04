-- SUMMARIZECOLUMNS(Store[Store], Year in {2023, 2024}, Weekend = TRUE, MAX(CALCULATE([Sales vs Target],
-- INDEX(2, ALL(Customer[City]), ORDERBY(City, ASC))), IF(HASONEVALUE(Country), ...))): Store does not
-- reach Country, so the IF is blank; Sales vs Target with the second city in order (blank first);
-- the city does not reach Target.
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
city AS (SELECT City FROM (SELECT DISTINCT City FROM Customer UNION SELECT NULL) ORDER BY City ASC NULLS FIRST LIMIT 1 OFFSET 1),
v AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
tg AS (
  SELECT st.Store, t.Target FROM Target t LEFT JOIN Store st ON st.StoreKey = t.StoreKey JOIN "Date" d ON d."Date" = t."Date"
  WHERE d.Year IN (2023, 2024) AND d.Weekend
),
m AS (
  SELECT v.Store,
    (SELECT sum(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM v.Store AND s.Year IN (2023, 2024) AND s.Weekend
       AND s.City IS NOT DISTINCT FROM (SELECT City FROM city)) AS a,
    (SELECT sum(Target) FROM tg WHERE tg.Store IS NOT DISTINCT FROM v.Store) AS t
  FROM v
),
r AS (SELECT Store, CASE WHEN t IS NULL OR t = 0 THEN NULL ELSE a / t END AS m0 FROM m)
SELECT * FROM r WHERE m0 IS NOT NULL
