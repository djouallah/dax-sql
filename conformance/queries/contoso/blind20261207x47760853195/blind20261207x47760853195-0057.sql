-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 57)
SELECT Product.Name, Date.Month, CityTarget.City, AGG("Products Sold") AS m1, AGG("Red Sales Kept") AS m2
FROM model
GROUP BY ALL
