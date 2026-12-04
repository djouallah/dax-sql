-- subcategories of Bikes; neither level is grouped, so neither is in scope; Level, through the row's context
-- transition, sees one subcategory filtered: Subcategory
SELECT DISTINCT Subcategory, false AS cat_in_scope, false AS sub_in_scope, 'Subcategory' AS level
FROM Product WHERE Category = 'Bikes'
ORDER BY Subcategory IS NOT NULL, lower(Subcategory)
