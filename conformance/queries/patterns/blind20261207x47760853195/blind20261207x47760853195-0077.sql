-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 77)
SELECT Employee.Title, AGG("Sales PY DateAdd") AS m1
FROM model
WHERE Product.Color = 'Black'
GROUP BY ALL
