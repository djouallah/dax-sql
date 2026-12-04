-- Signed In France or Not The Owner: every store and the blank row (Not The Owner keeps it);
-- COUNTROWS(Store) counts stored rows only, so the blank row has neither sales nor stores
WITH st AS (SELECT StoreKey, Country FROM Store UNION ALL SELECT NULL, NULL),
f AS (SELECT st.StoreKey, st.Country, x.amt FROM st LEFT JOIN (SELECT StoreKey, SUM(Amount) AS amt FROM Sales GROUP BY ALL) x USING (StoreKey)),
g AS (SELECT Country, grouping(Country) = 1 AS t, SUM(amt) AS sales, NULLIF(COUNT(StoreKey), 0) AS stores FROM f GROUP BY ROLLUP (Country))
SELECT * FROM g WHERE COALESCE(sales, stores) IS NOT NULL
ORDER BY t DESC, Country IS NOT NULL, lower(Country)
