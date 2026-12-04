-- SUMMARIZECOLUMNS(Store[Store], Region[Region], m0, m1, m2): two tables, every (store, region)
-- pair (each with its blank row); m0 is the same for every pair and never blank, so all stay.
-- m0 = LEN(years joined by ',') * LEN(products joined by ','): neither Date nor Product is
--   filtered by a store or a region; each VALUES has its table's blank row.
-- m1, m2: [Target Amount] and MAX(Target) of the Target rows of the store, if it is in the region
--   (Target's unmatched store keys: the blank store, in the blank region).
WITH geo AS (
  SELECT s."StoreKey" AS sk, s."Store" AS store, r."Region" AS region
  FROM Store s JOIN Country c ON c."CountryKey" = s."CountryKey" JOIN Region r ON r."RegionKey" = c."RegionKey"
),
t AS (SELECT geo.store, geo.region, t."Target" AS tgt FROM Target t LEFT JOIN geo ON geo.sk = t."StoreKey"),
y AS (SELECT DISTINCT "Year" AS v FROM "Date" UNION ALL SELECT NULL),
p AS (SELECT "Product" AS v FROM Product UNION SELECT NULL),
m0 AS (
  SELECT (SELECT sum(length(coalesce(v::varchar, ''))) + count(*) - 1 FROM y)
       * (SELECT sum(length(coalesce(v, ''))) + count(*) - 1 FROM p) AS m0
),
stores AS (SELECT "Store" AS store FROM Store UNION SELECT NULL),
regions AS (SELECT "Region" AS region FROM Region UNION SELECT NULL)
SELECT s.store, r.region, m0.m0,
  (SELECT sum(tgt) FROM t WHERE t.store IS NOT DISTINCT FROM s.store AND t.region IS NOT DISTINCT FROM r.region) AS m1,
  (SELECT max(tgt) FROM t WHERE t.store IS NOT DISTINCT FROM s.store AND t.region IS NOT DISTINCT FROM r.region) AS m2
FROM stores s CROSS JOIN regions r, m0
