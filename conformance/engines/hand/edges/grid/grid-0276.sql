-- brands of the products a Target row joins (BLANK = BLANK, so a blank Brand joins a blank one),
-- Target Amount over the joined Target rows of that brand
WITH j AS (
  SELECT DISTINCT p.Brand AS ob, t.Date, t.StoreKey, t.Brand, t.Target
  FROM Target AS t JOIN Product AS p ON COALESCE(t.Brand, '') = COALESCE(p.Brand, '')
  WHERE p.Color IN ('Black', 'Black') AND TRUE
)
SELECT g.ob, (SELECT SUM(t.Target) FROM Target AS t
  WHERE EXISTS (SELECT 1 FROM j WHERE j.ob IS NOT DISTINCT FROM g.ob
    AND j.Date IS NOT DISTINCT FROM t.Date AND j.StoreKey IS NOT DISTINCT FROM t.StoreKey
    AND j.Brand IS NOT DISTINCT FROM t.Brand AND j.Target IS NOT DISTINCT FROM t.Target)) AS v
FROM (SELECT DISTINCT ob FROM j) AS g
