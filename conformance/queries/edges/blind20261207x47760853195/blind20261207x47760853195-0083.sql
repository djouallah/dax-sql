-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 83)
SELECT AGG("Share In Scope") AS m1, AGG("Sales vs Target") AS m2
FROM model
WHERE (Country.Country = 'United States' OR Date.Quarter IN ('Q1', 'Q4'))
