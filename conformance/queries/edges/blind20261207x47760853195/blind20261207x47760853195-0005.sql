-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 5)
SELECT Product.Brand, SUM(Sales."Unit Price") AS a1, AGG("Sales PY") AS m2
FROM model
WHERE (Product.Color = 'Green' OR Region.Region = 'Americas')
GROUP BY ALL
