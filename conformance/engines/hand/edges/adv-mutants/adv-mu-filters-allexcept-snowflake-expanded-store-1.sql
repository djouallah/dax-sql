-- Europe role: only Europe's stores and their sales are visible. Per store: the store's sales;
-- every modifier that drops the store filter gives Europe's total (the role keeps the rest out);
-- REMOVEFILTERS(Country) and REMOVEFILTERS(Region) keep the store filter
WITH vs AS (
  SELECT st.* FROM Store st
  JOIN Country c ON c.CountryKey = st.CountryKey
  JOIN Region r ON r.RegionKey = c.RegionKey AND lower(r.Region) = 'europe'
),
s AS (SELECT vs.Store, s.Quantity * s."Unit Price" AS amt FROM Sales s JOIN vs ON vs.StoreKey = s.StoreKey),
g AS (SELECT DISTINCT Store FROM vs),
m AS (
  SELECT g.Store,
    (SELECT SUM(amt) FROM s WHERE s.Store = g.Store) AS amt,
    (SELECT SUM(amt) FROM s) AS t
  FROM g
)
SELECT Store, amt, t, t, t, t, t, amt, amt FROM m
ORDER BY Store
