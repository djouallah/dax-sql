-- role Europe: Region[Region] = "Europe" reaches Country, Store and from Store its sales, visits
-- and targets; rows of unknown stores (Store's blank row) are out, ALL(Sales) and ALL(Store) too
WITH st AS (
  SELECT st.StoreKey FROM Store st JOIN Country c ON c.CountryKey = st.CountryKey
  JOIN Region r ON r.RegionKey = c.RegionKey WHERE r.Region = 'Europe'
)
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM Sales WHERE StoreKey IN (SELECT StoreKey FROM st)),
  (SELECT NULLIF(COUNT(*), 0) FROM Sales WHERE StoreKey IN (SELECT StoreKey FROM st)),
  (SELECT COUNT(DISTINCT StoreKey) FROM st),
  (SELECT COUNT(DISTINCT StoreKey) FROM st),
  (SELECT COUNT(*) FROM st),
  (SELECT SUM(Visitors) FROM StoreVisit WHERE StoreKey IN (SELECT StoreKey FROM st)),
  (SELECT SUM(Target) FROM Target WHERE StoreKey IN (SELECT StoreKey FROM st))
