-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 99)
SELECT Store.Store, Region.Region, AGG("Quantity Or Zero") AS m1
FROM model
GROUP BY ROLLUP(Store.Store, Region.Region)
