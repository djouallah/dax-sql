-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 3)
-- roles: RedOnly
SELECT Customer.City, Date.Month, Product.Color, AGG("Share of Category") AS m1
FROM model
WHERE Category.Category = 'Accessories'
GROUP BY ALL
