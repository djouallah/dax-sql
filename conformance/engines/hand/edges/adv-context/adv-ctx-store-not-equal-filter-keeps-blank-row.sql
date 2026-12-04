-- Store[Store] <> "Paris Rivoli" keeps Store's blank row (a blank is not that name): the sales of
-- store keys matching no store stay; ALLNOBLANKROW(Store) beside it takes the blank row out
WITH s AS (
  SELECT st.StoreKey AS sk, st.Store, s.Quantity * s."Unit Price" AS amt FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
)
SELECT SUM(amt),
  SUM(amt) FILTER (WHERE Store IS DISTINCT FROM 'Paris Rivoli'),
  SUM(amt) FILTER (WHERE Store IS DISTINCT FROM 'Paris Rivoli'),
  SUM(amt) FILTER (WHERE sk IS NOT NULL AND Store IS DISTINCT FROM 'Paris Rivoli'),
  SUM(amt) FILTER (WHERE Store = 'Paris Rivoli')
FROM s
