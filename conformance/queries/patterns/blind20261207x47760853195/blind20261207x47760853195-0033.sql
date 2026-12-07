-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 33)
-- roles: Bikes
SELECT Product.Brand, AGG("Stock On Hand") AS m1, AGG("Sales Prior Month To Date") AS m2, AGG("Sales without Account Bridge") AS m3
FROM model
GROUP BY ALL
