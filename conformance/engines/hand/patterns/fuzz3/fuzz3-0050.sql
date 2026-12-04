-- RANKX over ALL(Currency[Currency]) of COUNTROWS('Product'), which Currency does not filter: one
-- value for every currency, rank 1 for every subcategory of Inventory's products.
WITH c AS (SELECT DISTINCT Currency FROM Currency UNION ALL SELECT NULL)
SELECT DISTINCT sc.Subcategory, (SELECT count(*) FROM c WHERE false) + 1
FROM Inventory i JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
