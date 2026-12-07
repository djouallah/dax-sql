-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 19)
SELECT dim_region.Region AS dim_region_Region, dim_duid.Region AS dim_duid_Region, AGG("Regional solar curtailed MWh") AS m1, AGG("Average price") AS m2, AGG("Demand MW") AS m3
FROM model
GROUP BY ALL
ORDER BY m3 DESC, dim_region.Region, dim_duid.Region FETCH FIRST 1 ROWS WITH TIES
