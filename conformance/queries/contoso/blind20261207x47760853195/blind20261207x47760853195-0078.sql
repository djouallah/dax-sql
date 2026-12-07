-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 78)
SELECT Date.Year, COUNT(DISTINCT Product.Price) AS a1, AGG("Sales YTD") AS m2, AGG("Avg Price") AS m3
FROM model
WHERE CityTarget.City NOT IN ('Rome') AND Date.Year = 2024
GROUP BY ALL
