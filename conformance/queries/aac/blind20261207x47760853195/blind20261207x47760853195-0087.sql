-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 87)
SELECT dim_interconnector.from_region, dim_region.Region, AGG("Demand MW") AS m1, AGG(Revenue) AS m2, AGG("Regional solar curtailed MWh") AS m3
FROM model
WHERE dim_month.month >= DATE '2026-07-01' AND dim_duid.TechnologyType IN ('Compression Reciprocating Engine', 'Photovoltaic Tracking Flat panel')
GROUP BY ALL
