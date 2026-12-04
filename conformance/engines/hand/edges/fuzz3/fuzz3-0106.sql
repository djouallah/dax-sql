-- m0 the sales lines against sales vs target at the total; m1 the lines; m2 the total's sales vs
-- target ranked among the regions' (with Region's blank row: stores matching no store or country)
WITH s AS (
  SELECT r.Region, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = co.RegionKey
),
t AS (
  SELECT r.Region, t.Target
  FROM Target t LEFT JOIN Store st ON st.StoreKey = t.StoreKey LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = co.RegionKey
),
regions AS (SELECT DISTINCT Region FROM Region UNION SELECT NULL),
per AS (
  SELECT g.Region,
    (SELECT SUM(amt) FROM s WHERE s.Region IS NOT DISTINCT FROM g.Region) /
      NULLIF((SELECT SUM(Target) FROM t WHERE t.Region IS NOT DISTINCT FROM g.Region), 0) AS v
  FROM regions g
),
tot AS (SELECT (SELECT SUM(amt) FROM s) / NULLIF((SELECT SUM(Target) FROM Target), 0) AS v)
SELECT
  (SELECT COUNT(*) FROM Sales) / NULLIF(tot.v, 0) AS m0,
  (SELECT COUNT(*) FROM Sales) AS m1,
  1 + (SELECT COUNT(*) FROM per WHERE COALESCE(per.v, 0) > COALESCE(tot.v, 0)) AS m2
FROM tot
