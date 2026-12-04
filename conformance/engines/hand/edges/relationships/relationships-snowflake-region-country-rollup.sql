-- Region -> Country -> Store -> Sales: each level's blank row takes what the level below cannot
-- place (unknown store keys reach Store's, Country's and Region's blank rows); combinations whose
-- every value is blank drop out
WITH st AS (
  SELECT StoreKey, CASE WHEN CountryKey IN (SELECT CountryKey FROM Country) THEN CountryKey END AS cok FROM Store
  UNION ALL SELECT NULL, NULL
),
co AS (
  SELECT CountryKey AS cok, Country, CASE WHEN RegionKey IN (SELECT RegionKey FROM Region) THEN RegionKey END AS rk FROM Country
  UNION ALL SELECT NULL, NULL, NULL
),
re AS (SELECT RegionKey AS rk, Region FROM Region UNION ALL SELECT NULL, NULL),
s AS (
  SELECT CASE WHEN s.StoreKey IN (SELECT StoreKey FROM Store) THEN s.StoreKey END AS sk,
         s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s
),
g AS (  -- each country row (with its region), the combinations that can hold a value
  SELECT re.Region, co.Country, co.cok, re.rk FROM co JOIN re ON re.rk IS NOT DISTINCT FROM co.rk
),
m AS (
  SELECT g.Region, g.Country,
    CASE WHEN g.cok IS NOT NULL THEN 1 END AS countries,
    (SELECT NULLIF(COUNT(StoreKey), 0) FROM st WHERE st.cok IS NOT DISTINCT FROM g.cok) AS stores,
    (SELECT NULLIF(COUNT(*), 0) FROM s JOIN st ON st.StoreKey IS NOT DISTINCT FROM s.sk WHERE st.cok IS NOT DISTINCT FROM g.cok) AS lines,
    (SELECT SUM(amt) FROM s JOIN st ON st.StoreKey IS NOT DISTINCT FROM s.sk WHERE st.cok IS NOT DISTINCT FROM g.cok) AS sales,
    (SELECT SUM(cost) FROM s JOIN st ON st.StoreKey IS NOT DISTINCT FROM s.sk WHERE st.cok IS NOT DISTINCT FROM g.cok) AS cost
  FROM g
)
SELECT * FROM m ORDER BY Region NULLS FIRST, Country NULLS FIRST
