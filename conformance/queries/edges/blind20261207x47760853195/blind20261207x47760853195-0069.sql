-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 69)
SELECT Product.Product, AGG("Total Weight") AS m1, AGG("Sales PY") AS m2
FROM model
WHERE Product.Brand <> 'Ünïcorn'
GROUP BY ALL
