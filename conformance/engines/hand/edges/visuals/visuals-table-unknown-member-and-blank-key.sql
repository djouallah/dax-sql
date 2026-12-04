-- every store but Paris Bercy, and the blank store (the blank row: sales and targets of a store key
-- no store has, which the "is not" filter keeps), and a total row: Sales Amount and Target Amount;
-- rows with both blank dropped
WITH sa AS (
  SELECT st.Store, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  WHERE st.Store IS DISTINCT FROM 'Paris Bercy'
), ta AS (
  SELECT st.Store, t.Target
  FROM Target AS t LEFT JOIN Store AS st ON st.StoreKey = t.StoreKey
  WHERE st.Store IS DISTINCT FROM 'Paris Bercy'
), stores AS (
  SELECT Store FROM sa UNION SELECT Store FROM ta
), rows_ AS (
  SELECT Store, false AS tot, (SELECT SUM(amt) FROM sa WHERE sa.Store IS NOT DISTINCT FROM x.Store) AS amount,
    (SELECT SUM(Target) FROM ta WHERE ta.Store IS NOT DISTINCT FROM x.Store) AS target
  FROM stores AS x
  UNION ALL
  SELECT NULL, true, (SELECT SUM(amt) FROM sa), (SELECT SUM(Target) FROM ta)
)
SELECT Store, tot, amount, target FROM rows_
WHERE amount IS NOT NULL OR target IS NOT NULL
ORDER BY tot DESC, Store IS NOT NULL, lower(Store)
