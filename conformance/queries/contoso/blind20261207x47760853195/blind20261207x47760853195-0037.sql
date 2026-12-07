-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 37)
SELECT AGG("Big Orders") AS m1, AGG("Line Value") AS m2
FROM model
WHERE Date.Quarter = 2
