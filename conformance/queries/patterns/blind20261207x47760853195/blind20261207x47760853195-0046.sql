-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 46)
SELECT Account.Account, AGG("Sales ISO YTD") AS m1, AGG("Basket Bike Attach %") AS m2
FROM model
WHERE Customer.Country IS NULL
GROUP BY ALL
HAVING m1 > 0
