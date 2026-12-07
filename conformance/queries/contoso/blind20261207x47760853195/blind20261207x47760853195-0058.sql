-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 58)
SELECT Category.Category, Product.Name, Date.Quarter, AGG("Product Count") AS m1
FROM model
WHERE (Date.Year = 2024 OR Customer.Customer NOT IN ('Bob')) AND Product.Name = 'Mountain Bike'
GROUP BY ALL
