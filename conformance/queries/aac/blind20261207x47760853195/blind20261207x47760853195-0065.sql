-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 65)
SELECT dim_region.State, AGG("Wind and solar curtailment rate") AS m1, AGG("Negative price days share") AS m2
FROM model
WHERE dim_region.Region = 'QLD1' AND (dim_region.State = 'South Australia' OR dim_duid.TechnologyType = 'Hydro - Gravity')
GROUP BY ALL
