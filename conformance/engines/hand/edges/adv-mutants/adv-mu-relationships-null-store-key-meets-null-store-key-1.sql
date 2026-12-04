-- under the Europe role (Region = Europe: its stores; the lines of keys no store has hidden with
-- Store's blank row), by the visible Sales[StoreKey]: lines, and the visitors of the visible
-- stores (Sales does not filter StoreVisit: the same on every row)
WITH eu AS (
  SELECT st.StoreKey FROM Store AS st
  JOIN Country AS c ON c.CountryKey = st.CountryKey JOIN Region AS r ON r.RegionKey = c.RegionKey
  WHERE r.Region = 'Europe'
)
SELECT s.StoreKey, COUNT(*),
  (SELECT SUM(v.Visitors) FROM StoreVisit AS v JOIN eu USING (StoreKey))
FROM Sales AS s JOIN eu USING (StoreKey)
GROUP BY s.StoreKey
ORDER BY s.StoreKey
