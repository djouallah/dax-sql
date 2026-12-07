-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 53)
SELECT dim_duid.TechnologyType, AGG("Charging MW") AS m1, SUM(fct_summary_daily.mwh) AS a2, AGG("No flow") AS m3
FROM model
WHERE dim_duid.TechnologyType IN ('Hydro - Gravity', 'Photovoltaic Flat panel', 'Wind - Onshore') AND (dim_duid.Renewable = FALSE OR dim_duid.Region IS NULL)
GROUP BY ROLLUP(dim_duid.TechnologyType)
ORDER BY a2 DESC, dim_duid.TechnologyType
