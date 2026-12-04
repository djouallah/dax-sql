-- role Europe: Region[Region] = "Europe" reaches Country, Store and from Store its profiles,
-- visits, sales and targets; the blank rows are out
WITH st AS (
  SELECT st.StoreKey FROM Store st JOIN Country c ON c.CountryKey = st.CountryKey
  JOIN Region r ON r.RegionKey = c.RegionKey WHERE r.Region = 'Europe'
)
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM st),
  (SELECT NULLIF(COUNT(*), 0) FROM StoreProfile WHERE StoreKey IN (SELECT StoreKey FROM st)),
  (SELECT NULLIF(COUNT(*), 0) FROM StoreVisit WHERE StoreKey IN (SELECT StoreKey FROM st)),
  (SELECT SUM(Visitors) FROM StoreVisit WHERE StoreKey IN (SELECT StoreKey FROM st)),
  (SELECT NULLIF(COUNT(*), 0) FROM Sales WHERE StoreKey IN (SELECT StoreKey FROM st)),
  (SELECT NULLIF(COUNT(*), 0) FROM Target WHERE StoreKey IN (SELECT StoreKey FROM st))
