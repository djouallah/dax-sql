-- per Country (with its blank row, which reaches Store's blank row and with it the profiles whose
-- store key matches no store): profiles, stores, floors
WITH g AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL),
p AS (
  SELECT c.Country, sp.Floors
  FROM StoreProfile sp LEFT JOIN Store st ON st.StoreKey = sp.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey
),
st AS (SELECT c.Country FROM Store st LEFT JOIN Country c ON c.CountryKey = st.CountryKey),
m AS (
  SELECT g.Country,
    (SELECT NULLIF(COUNT(*), 0) FROM p WHERE p.Country IS NOT DISTINCT FROM g.Country) AS profiles,
    (SELECT NULLIF(COUNT(*), 0) FROM st WHERE st.Country IS NOT DISTINCT FROM g.Country) AS stores,
    (SELECT SUM(Floors) FROM p WHERE p.Country IS NOT DISTINCT FROM g.Country) AS floors
  FROM g
)
SELECT * FROM m WHERE profiles IS NOT NULL OR stores IS NOT NULL OR floors IS NOT NULL
ORDER BY Country NULLS FIRST
