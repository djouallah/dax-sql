-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 85)
SELECT Date.Quarter, Customer.City, AGG("Sales YTD") AS m1, AGG("Product Count") AS m2, AGG("Big Orders") AS m3
FROM model
WHERE Date.Quarter >= 3 AND Category.Category IN ('Accessories', 'Bikes')
GROUP BY ALL
