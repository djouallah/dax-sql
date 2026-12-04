-- Two roles: a store is kept when either keeps it. Access Lookup: its country is mapped to the
-- user or to 'everyone'; Owner: its owner is '*' (the signed-in user is none of the named UPNs)
WITH ac AS (SELECT Country FROM Access WHERE UPN = 'everyone'),
st AS (SELECT * FROM Store WHERE Country IN (SELECT Country FROM ac) OR "Owner UPN" = '*'),
g AS (SELECT st.Country, st.Store, SUM(s.Amount)::DOUBLE AS v FROM st LEFT JOIN Sales s USING (StoreKey) GROUP BY ALL)
SELECT Country, Store, v AS sales,
  CASE WHEN v IS NULL THEN ''
       WHEN lower(Country) IN ('france', 'germany') THEN format('{:,.2f}', round(v, 2)) || ' €'
       WHEN lower(Country) = 'japan' THEN '¥' || format('{:,.0f}', round(v))
       ELSE format('{:,.2f}', round(v, 2)) END AS formatted
FROM g
ORDER BY Country IS NOT NULL, lower(Country), Store IS NOT NULL, lower(Store)
