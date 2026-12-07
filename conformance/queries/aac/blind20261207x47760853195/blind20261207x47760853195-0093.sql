-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 93)
SELECT dim_interconnector.from_region, AGG("Generation MWh") AS m1, MIN(fct_summary.mw) AS a2
FROM model
WHERE dim_duid.Renewable = TRUE
GROUP BY ALL
ORDER BY m1 DESC, dim_interconnector.from_region FETCH FIRST 1 ROWS WITH TIES
