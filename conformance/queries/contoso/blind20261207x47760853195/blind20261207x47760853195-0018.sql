-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 18)
SELECT AGG(Orders) AS m1, AGG("Best Customer Sales") AS m2, AGG(Quantity) AS m3
FROM model
WHERE Date.Month IN (11, 6, 12) AND Date.Year IN (2024)
