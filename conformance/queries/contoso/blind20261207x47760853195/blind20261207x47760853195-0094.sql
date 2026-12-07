-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 94)
SELECT Product.Name, Product.Color, AGG("Line Value") AS m1
FROM model
WHERE (Product.Name = 'Jersey' OR Date.Year IN (2024, 2023))
GROUP BY ALL
