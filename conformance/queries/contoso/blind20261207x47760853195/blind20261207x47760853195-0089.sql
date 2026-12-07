-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 89)
SELECT AGG("Share of Category") AS m1, AGG("All Sales") AS m2, AGG("Red Sales Kept") AS m3
FROM model
WHERE Date.Month = 7
