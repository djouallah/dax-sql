-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 19)
SELECT AGG("Line Value") AS m1, AGG("Best Customer Sales") AS m2, AGG(Orders) AS m3
FROM model
WHERE Date.Month >= 9
