-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 61)
SELECT AGG("Total Weight") AS m1, AVG(Target.Target) AS a2, AGG("Customers No Blank") AS m3
FROM model
WHERE Store.Store IN ('Paris Bercy', 'Paris Rivoli', 'Amsterdam Centraal') AND Target.Brand = 'Ünïcorn'
