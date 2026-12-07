-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 82)
-- roles: Paris
SELECT Customer.Customer, Date.Month, AGG("Line Value") AS m1
FROM model
WHERE Product.Color IN ('Blue', 'Black')
GROUP BY ALL
