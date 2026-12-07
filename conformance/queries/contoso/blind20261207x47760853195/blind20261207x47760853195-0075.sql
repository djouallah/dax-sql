-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 75)
SELECT Product.Color, Customer.Customer, Date.Month, AGG("Sales YTD") AS m1, AGG("Avg Price") AS m2, AGG("Products Sold") AS m3
FROM model
GROUP BY ALL
