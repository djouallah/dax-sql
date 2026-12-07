-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 99)
SELECT dim_month.month, AGG("Average generation MW") AS m1
FROM model
WHERE (dim_region.State = 'Western Australia' OR dim_month.month IN (DATE '2026-06-01', DATE '2026-07-01'))
GROUP BY ALL
