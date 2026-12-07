-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 2)
SELECT AGG("Red Sales") AS m1, AGG("Return Rate") AS m2
FROM model
WHERE (Date.Year = 2024 OR Date.Quarter NOT IN (2))
