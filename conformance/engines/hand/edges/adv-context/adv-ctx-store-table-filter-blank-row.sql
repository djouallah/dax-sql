-- Store, DISTINCT(Store) and FILTER(Store, ...) leave Store's blank row out (the sales of store keys
-- matching no store go); VALUES(Store) and ALL(Store) keep it
WITH s AS (
  SELECT st.StoreKey AS sk, s.Quantity * s."Unit Price" AS amt FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
)
SELECT SUM(amt),
  SUM(amt) FILTER (WHERE sk IS NOT NULL),
  SUM(amt),
  SUM(amt) FILTER (WHERE sk IS NOT NULL),
  SUM(amt) FILTER (WHERE sk IS NOT NULL),
  SUM(amt)
FROM s
