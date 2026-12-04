-- per region (and Region's blank row: the sales of unmatched stores): ALL(Country) and
-- ALLNOBLANKROW(Country) remove the region filter (Region is in Country's expanded table);
-- ALLNOBLANKROW keeps Country's blank row out (unmatched stores' sales go); ALL(Country[Country])
-- leaves the region filter
WITH g AS (SELECT DISTINCT Region FROM Region UNION SELECT NULL),
s AS (
  SELECT s.Quantity * s."Unit Price" AS amt, c.CountryKey AS ck, r.Region
  FROM Sales s
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = c.RegionKey
),
m AS (
  SELECT g.Region,
    (SELECT SUM(amt) FROM s WHERE s.Region IS NOT DISTINCT FROM g.Region) AS amt,
    (SELECT SUM(amt) FROM s) AS all_c,
    (SELECT SUM(amt) FROM s WHERE ck IS NOT NULL) AS anb,
    (SELECT SUM(amt) FROM s WHERE s.Region IS NOT DISTINCT FROM g.Region) AS all_col
  FROM g
)
SELECT * FROM m WHERE amt IS NOT NULL OR all_c IS NOT NULL OR anb IS NOT NULL OR all_col IS NOT NULL
ORDER BY Region NULLS FIRST
