-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 31)
SELECT Region.Region, AGG("Sales Amount") AS m1, AGG("Target Amount") AS m2, AGG("Shipped Amount") AS m3
FROM model
GROUP BY ALL
