-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 15)
SELECT AGG("Sales by Ship Date") AS m1, AGG("All Sales") AS m2, AGG("Products Sold") AS m3
FROM model
