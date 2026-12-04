-- Europe role: only sales of stores in Europe's countries are visible (unknown stores hidden)
WITH s AS (
  SELECT s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  JOIN Store st ON st.StoreKey = s.StoreKey
  JOIN Country c ON c.CountryKey = st.CountryKey
  JOIN Region r ON r.RegionKey = c.RegionKey
  WHERE lower(r.Region) = 'europe'
)
SELECT SUM(amt), SUM(amt), SUM(amt), SUM(amt), SUM(amt) FROM s
