-- Products joined to their subcategory on the key value.
SELECT p.SubcategoryKey + 0, p.Product, sc.Subcategory
FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey + 0 = p.SubcategoryKey + 0
