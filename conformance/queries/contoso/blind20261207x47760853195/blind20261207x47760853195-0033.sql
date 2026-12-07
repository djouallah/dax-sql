-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 33)
SELECT Date.Year, Customer.Customer, AGG("Red Sales") AS m1, AGG("Sales by Ship Date") AS m2
FROM model
WHERE Product.Color = 'Black' AND Date.Quarter = 1
GROUP BY ALL
