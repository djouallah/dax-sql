-- under the Europe role (Region = Europe: its stores, and through the both-directions one-to-one
-- their profiles; their sales): per Format of the visible profiles, whether the format is blank,
-- the stores and profiles of the format, their sales lines, the lines of each store times its
-- floors, the managers by StoreKey
WITH eu AS (
  SELECT st.StoreKey FROM Store AS st
  JOIN Country AS c ON c.CountryKey = st.CountryKey JOIN Region AS r ON r.RegionKey = c.RegionKey
  WHERE r.Region = 'Europe'
), prof AS (
  SELECT sp.* FROM StoreProfile AS sp JOIN eu USING (StoreKey)
), lines AS (
  SELECT StoreKey, COUNT(*) AS n FROM Sales GROUP BY StoreKey
)
SELECT p.Format, p.Format IS NULL,
  COUNT(*), COUNT(*), nullif(SUM(coalesce(l.n, 0)), 0),
  SUM(l.n * p.Floors),
  string_agg(p.Manager, ', ' ORDER BY p.StoreKey)
FROM prof AS p LEFT JOIN lines AS l USING (StoreKey)
GROUP BY p.Format
ORDER BY p.Format NULLS FIRST, 2
