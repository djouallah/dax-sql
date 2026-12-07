-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 29)
SELECT Product.Name, Category.Category, AGG("Product Count") AS m1, AGG(Customers) AS m2
FROM model
WHERE CityTarget.City NOT IN ('Paris') AND CityTarget.City IS NULL
GROUP BY ALL
HAVING m2 <> 0
