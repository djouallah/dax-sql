-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 43)
SELECT dim_duid.TechnologyType, dim_duid.Renewable, dim_region.State, AVG(fct_summary_daily.mwh) AS a1
FROM model
WHERE dim_interconnector.from_region IN ('TAS1', 'VIC1', 'NSW1') AND dim_duid.Renewable NOT IN (FALSE)
GROUP BY ALL
