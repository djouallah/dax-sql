-- (Color, SubcategoryKey) pairs that exist among the red/yellow products of keys 1 and 7 are one
-- filter; per subcategory: sales; ALL(Color) keeps the keys of the pairs; ALL(SubcategoryKey) the colors
WITH pairs AS (SELECT DISTINCT Color, SubcategoryKey FROM Product WHERE Color IN ('Red', 'Yellow') AND SubcategoryKey IN (1, 7)),
s AS (SELECT p.Color, p.SubcategoryKey, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey),
sub AS (SELECT SubcategoryKey, Subcategory FROM Subcategory UNION ALL SELECT NULL, NULL),
m AS (
  SELECT b.Subcategory,
    (SELECT SUM(amt) FROM s WHERE s.SubcategoryKey IS NOT DISTINCT FROM b.SubcategoryKey AND (Color, SubcategoryKey) IN (SELECT (Color, SubcategoryKey) FROM pairs)) AS a,
    (SELECT SUM(amt) FROM s WHERE s.SubcategoryKey IS NOT DISTINCT FROM b.SubcategoryKey AND SubcategoryKey IN (SELECT SubcategoryKey FROM pairs)) AS c,
    (SELECT SUM(amt) FROM s WHERE s.SubcategoryKey IS NOT DISTINCT FROM b.SubcategoryKey AND Color IN (SELECT Color FROM pairs)) AS d
  FROM sub b
)
SELECT * FROM m WHERE a IS NOT NULL OR c IS NOT NULL OR d IS NOT NULL ORDER BY Subcategory NULLS FIRST
