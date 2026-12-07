-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 44)
SELECT Product.Brand, Category.Category, Product.Color, AGG(Customers) AS m1
FROM model
WHERE Date.Year = 2022 AND (Currency.Currency = 'Euro' OR Subcategory.Subcategory IN ('Gloves', 'Lights', 'Wheels'))
GROUP BY ALL
