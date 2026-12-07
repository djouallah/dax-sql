-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 80)
SELECT Date.Quarter, AGG("Red Sales Kept") AS m1
FROM model
WHERE (Date.Quarter = 3 OR Date.Year <> 2024)
GROUP BY ALL
