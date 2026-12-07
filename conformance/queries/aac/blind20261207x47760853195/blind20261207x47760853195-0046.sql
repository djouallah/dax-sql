-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 46)
SELECT dim_region.State, dim_duid.FuelSourceDescriptor, dim_duid.Renewable, AGG("Output MWh hourly") AS m1, AGG("Average MW") AS m2
FROM model
WHERE dim_duid.TechnologyType IN ('Photovoltaic Flat panel', 'Steam Sub-Critical', 'Battery Storage')
GROUP BY ALL
