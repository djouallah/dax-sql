-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 14)
SELECT AGG("Customers No Blank") AS m1, AGG("Total Cost") AS m2, AGG("Unshipped Lines") AS m3
FROM model
