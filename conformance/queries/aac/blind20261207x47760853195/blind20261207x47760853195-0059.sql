-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 59)
SELECT dim_duid.Renewable, dim_region.State, dim_duid.TechnologyType, AGG("Regional wind available MWh") AS m1, AGG("Curtailment rate") AS m2
FROM model
WHERE dim_time.hour IN (0, 16, 14) AND (dim_time.hour = 21 OR dim_month.month NOT IN (DATE '2026-06-01'))
GROUP BY ALL
