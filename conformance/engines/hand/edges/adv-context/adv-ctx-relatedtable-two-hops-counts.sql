WITH st AS (SELECT st.StoreKey, c.RegionKey FROM Store st JOIN Country c ON c.CountryKey = st.CountryKey),
s AS (SELECT st.RegionKey, s.Quantity * s."Unit Price" AS amt FROM Sales s JOIN st ON st.StoreKey = s.StoreKey)
SELECT r.RegionKey, r.Region,
  (SELECT NULLIF(COUNT(*), 0) FROM st WHERE st.RegionKey = r.RegionKey),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.RegionKey = r.RegionKey),
  (SELECT SUM(amt) FROM s WHERE s.RegionKey = r.RegionKey)
FROM Region r
ORDER BY r.RegionKey
