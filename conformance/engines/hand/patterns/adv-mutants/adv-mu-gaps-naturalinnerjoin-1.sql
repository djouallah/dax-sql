-- every product (no blank row) with its subcategory when that is not a Components one
SELECT p.SubcategoryKey, p.Product, sc.Subcategory
FROM Product p LEFT JOIN (SELECT * FROM Subcategory WHERE CategoryKey <> 4) sc ON sc.SubcategoryKey = p.SubcategoryKey
