-- By category (the Category blank row too): the VAR keeps the category's sales; the measure in
-- CALCULATE gives every category's sales.
WITH s AS (
  SELECT sc.CategoryKey, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey),
c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL)
SELECT c.Category, (SELECT SUM(amt) FROM s WHERE s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey), (SELECT SUM(amt) FROM s)
FROM c
