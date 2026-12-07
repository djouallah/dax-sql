-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 66)
SELECT AGG("Big Customers") AS m1, AGG("Target Amount") AS m2, AGG("Total Quantity") AS m3
FROM model
WHERE Date.Year NOT IN (2024) AND StoreProfile.Format = 'Flagship'
