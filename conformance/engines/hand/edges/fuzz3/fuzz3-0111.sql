-- countries (with the blank row) x formats (the profile's blank row holds stores without a profile and
-- Store's blank row): the sales amount
WITH c AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL),
f AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
s AS (
  SELECT co.Country, sp.Format, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
)
SELECT c.Country, f.Format,
  (SELECT SUM(amt) FROM s WHERE s.Country IS NOT DISTINCT FROM c.Country AND s.Format IS NOT DISTINCT FROM f.Format) AS m0
FROM c, f
