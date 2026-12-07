-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 77)
SELECT Region.Region, AGG("Unshipped Lines") AS m1
FROM model
WHERE Product.Product = ' Spaced Lamp'
GROUP BY ALL
