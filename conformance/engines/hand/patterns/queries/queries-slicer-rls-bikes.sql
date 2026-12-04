-- Role Bikes: the subcategories of the Bikes category.
SELECT DISTINCT sc.Subcategory FROM Subcategory sc JOIN Category c ON c.CategoryKey = sc.CategoryKey
WHERE c.Category = 'Bikes' ORDER BY 1
