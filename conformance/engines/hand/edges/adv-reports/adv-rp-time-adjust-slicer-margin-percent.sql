-- the Per Customer item picked: Margin / distinct non-blank customers; Margin % is not in the
-- item's list but its ratio is the same whether its parts are divided or not; Customers No Blank
-- itself untouched. Per Region (the blank row takes sales of no store) and a grand total.
WITH f AS (
  SELECT r.Region, s.CustomerKey, s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales AS s
  LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region AS r ON r.RegionKey = c.RegionKey
), core AS (
  SELECT Region, grouping(Region) = 1 AS rt, SUM(amt) AS amt, SUM(cost) AS cost,
    COUNT(DISTINCT CustomerKey) AS custs
  FROM f GROUP BY ROLLUP (Region)
), m AS (
  SELECT *, CASE WHEN amt IS NULL AND cost IS NULL THEN NULL ELSE coalesce(amt, 0) - coalesce(cost, 0) END AS margin
  FROM core
)
SELECT Region, rt,
  CASE WHEN custs = 0 THEN NULL ELSE margin / custs END,
  CASE WHEN amt IS NULL OR amt = 0 THEN NULL ELSE margin / amt END,
  nullif(custs, 0)
FROM m
WHERE margin IS NOT NULL OR nullif(custs, 0) IS NOT NULL
ORDER BY rt DESC, lower(Region) NULLS FIRST
