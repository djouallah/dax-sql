-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 19)
SELECT Product.Color, AGG(Margin) AS m1
FROM model
WHERE Store.Store IN ('New York 5th Ave', 'Amsterdam Centraal', 'Paris Rivoli')
GROUP BY ALL
