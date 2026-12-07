-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 25)
SELECT CityTarget.City, Date.Quarter, Product.Name, AGG("Sales YTD") AS m1
FROM model
WHERE Category.Category = 'Clothing'
GROUP BY ALL
ORDER BY m1 DESC, CityTarget.City, Date.Quarter, Product.Name
