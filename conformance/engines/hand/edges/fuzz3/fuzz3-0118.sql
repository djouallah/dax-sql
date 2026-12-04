-- role Europe (Region -> Country -> Store -> profiles, sales; no blank rows): format x weekend (Date's
-- blank row kept): the cell's total cost ranked among the role's stores' (the format filter kept)
WITH st AS (
  SELECT st.StoreKey, st.Store FROM Store st JOIN Country c ON c.CountryKey = st.CountryKey
  JOIN Region r ON r.RegionKey = c.RegionKey WHERE r.Region = 'Europe'
),
fmts AS (SELECT DISTINCT Format FROM StoreProfile WHERE StoreKey IN (SELECT StoreKey FROM st)),
wk AS (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL),
s AS (
  SELECT st.Store, sp.Format, d.Weekend, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s JOIN st ON st.StoreKey = s.StoreKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey LEFT JOIN "Date" d ON d."Date" = s."Order Date"
),
x AS (
  SELECT f.Format, w.Weekend,
    (SELECT SUM(cost) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format AND s.Weekend IS NOT DISTINCT FROM w.Weekend) AS cur
  FROM fmts f, wk w
)
SELECT x.Format, x.Weekend,
  1 + (SELECT COUNT(*) FROM (SELECT DISTINCT Store FROM st) a
       WHERE COALESCE((SELECT SUM(cost) FROM s WHERE s.Store = a.Store AND s.Format IS NOT DISTINCT FROM x.Format
                         AND s.Weekend IS NOT DISTINCT FROM x.Weekend), 0) > COALESCE(x.cur, 0)) AS m0
FROM x
