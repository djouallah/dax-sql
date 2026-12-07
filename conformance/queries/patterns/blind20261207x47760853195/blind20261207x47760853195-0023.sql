-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 23)
-- roles: Bikes
SELECT AGG("Avg Daily Rate Relationship") AS m1
FROM model
WHERE Date.Year IN (2023, 2022) AND Employee.Title NOT IN ('Director')
