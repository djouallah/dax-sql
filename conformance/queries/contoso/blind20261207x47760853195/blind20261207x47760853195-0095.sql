-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 95)
SELECT Date.Month, Customer.City, Date.Year, AGG(Orders) AS m1, AGG(Quantity) AS m2
FROM model
WHERE (Product.Name = 'Road Bike' OR Customer.Customer = 'Erin')
GROUP BY ALL
