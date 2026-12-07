-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 27)
SELECT AGG("Sales YTD") AS m1, SUM(Returns.ReturnQty) AS a2, AGG("Red Sales") AS m3
FROM model
WHERE CityTarget.City <> 'Rome'
