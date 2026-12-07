-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 63)
SELECT dim_month.month, dim_duid.TechnologyType, dim_region.State, SUM(fct_region.price) AS a1
FROM model
WHERE dim_duid.Region IS NULL
GROUP BY ALL
HAVING a1 <> 0
