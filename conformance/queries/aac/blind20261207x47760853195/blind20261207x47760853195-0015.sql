-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 15)
SELECT dim_duid.Renewable, dim_month.month, dim_duid.TechnologyType, AGG("Flow MW") AS m1, AGG("Renewable share") AS m2
FROM model
GROUP BY ALL
ORDER BY m1 DESC, dim_duid.Renewable, dim_month.month, dim_duid.TechnologyType FETCH FIRST 5 ROWS WITH TIES
