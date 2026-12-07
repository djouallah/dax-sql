-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 8)
SELECT dim_region.Region, AGG("Charging MW") AS m1, AGG("Renewable share change") AS m2
FROM model
WHERE dim_duid.Renewable NOT IN (TRUE)
GROUP BY ALL
ORDER BY m2 DESC, dim_region.Region
