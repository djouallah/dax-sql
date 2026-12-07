-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 40)
SELECT dim_month.month, dim_duid.TechnologyType, AGG(Hours) AS m1, AGG("Flow MW") AS m2, AGG("Flow utilisation") AS m3
FROM model
GROUP BY ALL
HAVING m2 > 0
