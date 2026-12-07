-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 17)
SELECT dim_time.hour, dim_duid.Renewable, dim_duid.TechnologyType, AVG(fct_summary_daily.mwh) AS a1
FROM model
WHERE dim_duid.Region IS NULL
GROUP BY ALL
HAVING a1 > 0
