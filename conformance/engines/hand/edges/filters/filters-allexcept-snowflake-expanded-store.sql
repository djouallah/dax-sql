-- Under Region = Europe (Region -> Country -> Store), by Store[Store] (every store, and the blank row
-- of keys no store has): the store's sales; with Store's
-- filters but the region removed (ALLEXCEPT(Store, Region), ALLEXCEPT(Sales, Region),
-- REMOVEFILTERS(Store[Store])): Europe's sales; with the region's filter removed too
-- (ALLEXCEPT(Store, Country), REMOVEFILTERS(Store), whose expanded table holds Region): all sales;
-- REMOVEFILTERS of Country or Region leave the store's own filter: its sales
WITH f AS (
  SELECT st.Store, lower(r.Region) = 'europe' AS europe, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region AS r ON r.RegionKey = c.RegionKey
),
g AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),  -- every store and the blank row
m AS (
  SELECT g.Store,
    (SELECT SUM(amt) FROM f WHERE f.Store IS NOT DISTINCT FROM g.Store AND europe) AS sales,
    (SELECT SUM(amt) FROM f WHERE europe) AS eu,
    (SELECT SUM(amt) FROM f) AS total,
    (SELECT SUM(amt) FROM f WHERE f.Store IS NOT DISTINCT FROM g.Store) AS store_any
  FROM g
)
SELECT Store, sales, eu, total, eu, total, eu, store_any, store_any FROM m
WHERE sales IS NOT NULL OR eu IS NOT NULL OR total IS NOT NULL OR store_any IS NOT NULL
ORDER BY Store IS NOT NULL, Store COLLATE en_us
