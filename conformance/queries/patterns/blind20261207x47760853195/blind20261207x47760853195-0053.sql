-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 53)
-- roles: Bikes
SELECT Employee.Title, Category.Category, AVG(Budget.Budget) AS a1
FROM model
WHERE (Product.Brand = 'Fabrikam' OR Date.Year = 2023) AND (Product.Brand = 'Fabrikam' OR (Subcategory.Subcategory = 'Touring Bikes' OR (Employee.Title = 'VP Online' OR Product.Color NOT IN ('Black'))))
GROUP BY ALL
HAVING a1 > 0
