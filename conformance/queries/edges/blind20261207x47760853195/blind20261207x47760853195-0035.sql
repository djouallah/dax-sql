-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 35)
SELECT Target.Brand, Region.Region, AGG("Total Quantity") AS m1, GROUPING(Target.Brand) AS subtotal
FROM model
GROUP BY ROLLUP(Target.Brand, Region.Region)
