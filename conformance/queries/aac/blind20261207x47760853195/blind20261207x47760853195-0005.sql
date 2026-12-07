-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 5)
SELECT dim_month.month, AGG("Generation share") AS m1, AGG("Storage MWh") AS m2, AGG("Net interchange MW") AS m3
FROM model
WHERE dim_duid.TechnologyType IN ('Photovoltaic Tracking Flat panel', 'Compression Reciprocating Engine')
GROUP BY ALL
