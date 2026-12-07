-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 41)
SELECT Date.Year, AGG("Sales YoY %") AS m1
FROM model
WHERE Product.Color <> 'Céladon' AND Store.Store NOT IN ('New York 5th Ave')
GROUP BY ALL
ORDER BY m1 DESC, Date.Year
