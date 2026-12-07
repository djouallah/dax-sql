-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 31)
SELECT Date.Month, CityTarget.City, Product.Color, COUNT(DISTINCT CityTarget.Target) AS a1, AGG("Sales YTD") AS m2
FROM model
WHERE Date.Month >= 2 AND Product.Name NOT IN ('Mountain Bike')
GROUP BY ROLLUP(Date.Month, CityTarget.City, Product.Color)
