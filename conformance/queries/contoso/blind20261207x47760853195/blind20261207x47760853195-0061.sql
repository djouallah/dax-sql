-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 61)
SELECT Customer.City, Date.Year, Product.Color, AGG("Sales by Ship Date") AS m1
FROM model
WHERE Date.Month <> 4 AND Customer.City = 'Rome'
GROUP BY ALL
