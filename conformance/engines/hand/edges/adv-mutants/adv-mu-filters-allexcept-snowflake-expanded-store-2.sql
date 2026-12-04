-- per country (and Country's blank row: unmatched stores' sales), under the store-key filter:
-- the sales; ALLEXCEPT(Store, Country[Country]) every sale of the country; REMOVEFILTERS(Country)
-- the filtered stores' sales; ALL(Store) every sale
WITH g AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL),
s AS (
  SELECT c.Country, st.StoreKey, s.Quantity * s."Unit Price" AS amt,
    st.StoreKey IN ('PAR-01', 'PAR-02', 'AMS-01') AS inset
  FROM Sales s
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey
),
m AS (
  SELECT g.Country,
    (SELECT SUM(amt) FROM s WHERE s.Country IS NOT DISTINCT FROM g.Country AND inset) AS amt,
    (SELECT SUM(amt) FROM s WHERE s.Country IS NOT DISTINCT FROM g.Country) AS ae,
    (SELECT SUM(amt) FROM s WHERE inset) AS rc,
    (SELECT SUM(amt) FROM s) AS a
  FROM g
)
SELECT * FROM m WHERE amt IS NOT NULL OR ae IS NOT NULL OR rc IS NOT NULL OR a IS NOT NULL
ORDER BY Country NULLS FIRST
