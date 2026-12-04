-- per customer key (Customer's blank row for unknown keys included): Store is not filtered by the
-- customer (all its rows; COUNTROWS leaves out the blank row); with CROSSFILTER BOTH the stores the lines reach
-- (not counting Store's blank row), and with Store -> Country both ways too the
-- countries those stores reach (not counting blank rows)
WITH c AS (SELECT CustomerKey AS ck FROM Customer UNION ALL SELECT NULL),
s AS (
  SELECT CASE WHEN s.CustomerKey IN (SELECT CustomerKey FROM Customer) THEN s.CustomerKey END AS ck,
         st.StoreKey AS sk, co.CountryKey AS cok
  FROM Sales s
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
),
n AS (SELECT (SELECT COUNT(*) FROM Store) AS stores, (SELECT COUNT(*) FROM Country) AS countries),
m AS (
  SELECT c.ck,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.ck IS NOT DISTINCT FROM c.ck) AS lines,
    (SELECT stores FROM n) AS stores,
    (SELECT NULLIF(COUNT(DISTINCT sk), 0)
       FROM s WHERE s.ck IS NOT DISTINCT FROM c.ck) AS reached,
    (SELECT NULLIF(COUNT(DISTINCT cok), 0)
       FROM s WHERE s.ck IS NOT DISTINCT FROM c.ck) AS countries,
    (SELECT countries FROM n) AS onehop
  FROM c
)
SELECT * FROM m ORDER BY ck NULLS FIRST
