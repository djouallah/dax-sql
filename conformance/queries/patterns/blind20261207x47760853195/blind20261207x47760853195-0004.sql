-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 4)
SELECT AGG("Budget at Valid Grain") AS m1, AGG("Cumulative Sales All Dates") AS m2
FROM model
WHERE Date."Fiscal Year" = 2025
