-- per Store[Store]: Product unfiltered; with the brand relationship both ways, the products whose
-- brand has a target at that store (a blank brand matches a blank brand)
WITH g AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
t AS (SELECT st.Store, t.Brand FROM Target t LEFT JOIN Store st ON st.StoreKey = t.StoreKey),
m AS (
  SELECT g.Store,
    (SELECT NULLIF(COUNT(*), 0) FROM Product) AS plain,
    (SELECT NULLIF(COUNT(*), 0) FROM Product p WHERE EXISTS
       (SELECT 1 FROM t WHERE t.Store IS NOT DISTINCT FROM g.Store AND t.Brand IS NOT DISTINCT FROM p.Brand)) AS both_
  FROM g
)
SELECT * FROM m WHERE plain IS NOT NULL OR both_ IS NOT NULL
ORDER BY Store NULLS FIRST
