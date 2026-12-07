-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 9)
SELECT AGG("Negative price share") AS m1, MIN(fct_summary.price) AS a2, AGG("Wind and solar curtailed MWh") AS m3
FROM model
WHERE dim_duid.Region NOT IN ('WA1')
