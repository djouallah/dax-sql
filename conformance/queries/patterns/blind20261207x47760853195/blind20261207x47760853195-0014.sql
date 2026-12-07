-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 14)
SELECT AGG("Customers To Date") AS m1, AGG("Sales Amount") AS m2, AGG("Sales PY DateAdd") AS m3
FROM model
