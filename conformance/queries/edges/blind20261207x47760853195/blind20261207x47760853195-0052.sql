-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 52)
SELECT Region.Region, Product.Color, StoreProfile.Format, AGG("Sales YTD") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Region.Region, Product.Color, StoreProfile.Format
