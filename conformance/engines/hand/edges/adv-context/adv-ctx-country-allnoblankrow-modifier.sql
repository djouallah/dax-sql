-- ALLNOBLANKROW(Country[Country]) as a modifier, and the ALLNOBLANKROW table filters, keep
-- Country's / Store's blank row out: the sales of store keys matching no store go
WITH s AS (
  SELECT s.Quantity * s."Unit Price" AS amt, st.StoreKey AS sk, c.CountryKey AS ck, r.Region
  FROM Sales s
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = c.RegionKey
)
SELECT SUM(amt),
  SUM(amt) FILTER (WHERE ck IS NOT NULL),
  SUM(amt) FILTER (WHERE ck IS NOT NULL),
  SUM(amt) FILTER (WHERE sk IS NOT NULL),
  SUM(amt) FILTER (WHERE Region IS NOT NULL AND Region <> '')
FROM s
