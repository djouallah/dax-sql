-- per Country (its blank row holds Store's blank row only): the one store name, else "several"
WITH g AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL),
st AS (
  SELECT c.Country, st.Store FROM Store st LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  UNION ALL SELECT NULL, NULL
),
s AS (
  SELECT c.Country, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Country c ON c.CountryKey = st.CountryKey
),
v AS (
  SELECT g.Country,
    (SELECT COUNT(DISTINCT COALESCE(st.Store, chr(0))) FROM st WHERE st.Country IS NOT DISTINCT FROM g.Country) AS n,
    (SELECT MIN(st.Store) FROM st WHERE st.Country IS NOT DISTINCT FROM g.Country) AS one,
    (SELECT SUM(amt) FROM s WHERE s.Country IS NOT DISTINCT FROM g.Country) AS amt
  FROM g
)
SELECT Country, CASE WHEN n = 1 THEN one ELSE 'several' END, n = 1, amt
FROM v
ORDER BY Country NULLS FIRST
