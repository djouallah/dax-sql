-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 56)
SELECT AGG("Order Lines") AS m1
FROM model
WHERE Date.Month <> 8
