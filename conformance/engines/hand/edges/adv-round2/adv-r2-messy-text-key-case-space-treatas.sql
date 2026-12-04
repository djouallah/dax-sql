-- TREATAS of typed keys onto Store[StoreKey]: text compares ignoring case, not spaces (leading or
-- trailing); by the stores matched: their lines and the store count
WITH k AS (SELECT * FROM (VALUES ('ams-01'), ('PAR-01 '), (' NYC-01'), ('Sfo-01'), ('tyo-01  ')) v(k)),
st AS (SELECT * FROM Store WHERE StoreKey IN (SELECT StoreKey FROM Store, k WHERE lower(Store.StoreKey) = lower(k.k)))
SELECT st.StoreKey, st.Store,
  (SELECT NULLIF(COUNT(*), 0) FROM Sales x WHERE x.StoreKey = st.StoreKey), 1
FROM st
ORDER BY st.StoreKey COLLATE en_us
