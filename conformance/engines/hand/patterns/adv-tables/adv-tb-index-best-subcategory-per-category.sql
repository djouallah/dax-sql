-- Per category: its subcategory with the most sales (ties and unsold by name); at the total, over
-- every subcategory. Category's blank row holds only Subcategory's blank row: blank, dropped.
WITH amt AS (
  SELECT sc.SubcategoryKey, sum(sa.Quantity * sa."Net Price") AS s
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  GROUP BY sc.SubcategoryKey),
subs AS (
  SELECT c.Category, sc.Subcategory, a.s
  FROM Subcategory sc JOIN Category c ON c.CategoryKey = sc.CategoryKey
  LEFT JOIN amt a ON a.SubcategoryKey = sc.SubcategoryKey),
percat AS (
  SELECT Category, Subcategory, s, sum(s) OVER (PARTITION BY Category, Subcategory) AS ss FROM subs),
bycat AS (
  SELECT Category, arg_min(Subcategory, (-coalesce(ss, 0), Subcategory COLLATE en_us)) AS best
  FROM (SELECT DISTINCT Category, Subcategory, ss FROM percat) GROUP BY Category),
allsub AS (
  SELECT Subcategory, sum(s) AS ss FROM subs GROUP BY Subcategory)
SELECT Category AS cat, false AS t, best FROM bycat
UNION ALL
SELECT NULL, true, arg_min(Subcategory, (-coalesce(ss, 0), Subcategory COLLATE en_us)) FROM allsub
ORDER BY t, cat COLLATE en_us NULLS FIRST
