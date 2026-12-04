-- By StoreProfile[Format] ("" apart from the blank format: the NULL format plus StoreProfile's
-- blank row, which stands for the stores with no profile). The format filters Store over the
-- both-directions one-to-one, and Sales from Store. Store and profile rows (no blank rows), sales
-- lines (Store's blank row, the unknown and NULL store keys, has no profile: the blank format), the sum over stores of lines times the profile's floors, and the managers by store key.
WITH sp AS (  -- each store with its profile's format (blank for no profile)
  SELECT s.StoreKey, p.Format, p.Floors FROM Store s LEFT JOIN StoreProfile p ON p.StoreKey = s.StoreKey),
f AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
sl AS (SELECT StoreKey, COUNT(*) AS lines FROM Sales GROUP BY StoreKey)
SELECT f.Format, f.Format IS NULL,
  (SELECT NULLIF(COUNT(*), 0) FROM sp WHERE sp.Format IS NOT DISTINCT FROM f.Format),
  (SELECT NULLIF(COUNT(*), 0) FROM StoreProfile p WHERE p.Format IS NOT DISTINCT FROM f.Format),
  (SELECT NULLIF(COUNT(*), 0) FROM Sales x LEFT JOIN sp ON sp.StoreKey = x.StoreKey WHERE sp.Format IS NOT DISTINCT FROM f.Format),
  (SELECT SUM(sl.lines * sp.Floors) FROM sp JOIN sl ON sl.StoreKey = sp.StoreKey WHERE sp.Format IS NOT DISTINCT FROM f.Format),
  (SELECT string_agg(p.Manager, ', ' ORDER BY p.StoreKey COLLATE en_us) FROM StoreProfile p WHERE p.Format IS NOT DISTINCT FROM f.Format)
FROM f
ORDER BY f.Format COLLATE en_us NULLS FIRST, f.Format IS NULL
