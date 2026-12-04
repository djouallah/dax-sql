-- per store name, lines and visitors; keys no store has fall in the blank row
WITH l AS (
  SELECT st.Store, COUNT(*) AS l FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey GROUP BY st.Store
),
v AS (
  SELECT st.Store, SUM(v.Visitors) AS v FROM StoreVisit v LEFT JOIN Store st ON st.StoreKey = v.StoreKey GROUP BY st.Store
),
n AS (SELECT Store FROM l UNION SELECT Store FROM v)
SELECT n.Store, l.l, v.v
FROM n LEFT JOIN l ON l.Store IS NOT DISTINCT FROM n.Store LEFT JOIN v ON v.Store IS NOT DISTINCT FROM n.Store
WHERE l.l IS NOT NULL OR v.v IS NOT NULL
ORDER BY n.Store COLLATE en_us NULLS FIRST
