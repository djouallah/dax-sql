-- The Europe role on Region: only the stores of its countries are visible (no blank row, as the
-- sales of unknown store keys are hidden too). Each visible store name with its Sales Amount,
-- RANKX dense descending and skip ascending (a blank compared as 0), and the visible store rows
-- and names.
WITH st AS (
  SELECT s.StoreKey, s.Store FROM Store s
  JOIN Country c ON c.CountryKey = s.CountryKey JOIN Region r ON r.RegionKey = c.RegionKey
  WHERE r.Region = 'Europe'),
n AS (
  SELECT k.Store,
    (SELECT SUM(x.Quantity * x."Unit Price") FROM Sales x JOIN st ON st.StoreKey = x.StoreKey WHERE st.Store = k.Store) AS sales
  FROM (SELECT DISTINCT Store FROM st) k)
SELECT Store, sales,
  DENSE_RANK() OVER (ORDER BY COALESCE(sales, 0) DESC),
  RANK() OVER (ORDER BY COALESCE(sales, 0) ASC),
  (SELECT COUNT(*) FROM st),
  (SELECT COUNT(DISTINCT Store) FROM st)
FROM n
ORDER BY Store COLLATE en_us
