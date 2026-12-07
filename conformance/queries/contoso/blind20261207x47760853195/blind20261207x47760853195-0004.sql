-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 4)
SELECT AGG("Product Count") AS m1
FROM model
WHERE Customer.Customer = 'Dan' AND Product.Color = 'Blue'
