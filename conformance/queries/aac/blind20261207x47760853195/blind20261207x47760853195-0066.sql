-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 66)
SELECT AGG("Demand MWh") AS m1, MIN(fct_summary_daily.mwh) AS a2, AGG(Revenue) AS m3
FROM model
WHERE dim_time.hour = 10
