-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 72)
SELECT Product.Name, Date.Month, AGG("Target Total") AS m1
FROM model
WHERE (Product.Name = 'Jersey' OR Date.Year >= 2024)
GROUP BY ALL
