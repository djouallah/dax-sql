-- Category x Country with both subtotals. Level is never blank: every pair is there, the blank rows
-- of Product and Store (one sides of Sales) too. Level is Category where Category is grouped, its
-- share over the categories of the same country; Total and 1 elsewhere.
WITH cats AS (SELECT DISTINCT Category, false AS tc FROM Product UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true),
ctry AS (SELECT DISTINCT Country, false AS tk FROM Store UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true),
f AS (
  SELECT p.Category, st.Country, s.Amount FROM Sales AS s
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
),
r AS (
  SELECT c.Category, k.Country, c.tc, k.tk,
    (SELECT SUM(Amount) FROM f WHERE (c.tc OR f.Category IS NOT DISTINCT FROM c.Category) AND (k.tk OR f.Country IS NOT DISTINCT FROM k.Country)) AS amt,
    (SELECT SUM(Amount) FROM f WHERE (k.tk OR f.Country IS NOT DISTINCT FROM k.Country)) AS parent
  FROM cats AS c CROSS JOIN ctry AS k
)
SELECT Category, Country, tc, tk, amt,
  CASE WHEN tc THEN 'Total' ELSE 'Category' END AS lvl,
  CASE WHEN tc THEN 1 ELSE amt / parent END AS share
FROM r ORDER BY tc DESC, Category IS NOT NULL, lower(Category), tk DESC, Country IS NOT NULL, lower(Country)
