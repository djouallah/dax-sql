-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 79)
SELECT Region.Region, Date.Quarter, Target.Brand, AGG(Customers) AS m1, AGG("Margin %") AS m2
FROM model
GROUP BY ALL
