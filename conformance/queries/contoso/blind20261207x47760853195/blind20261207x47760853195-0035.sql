-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 35)
SELECT Product.Name, AGG(Customers) AS m1, COUNT(DISTINCT Returns.ReturnQty) AS a2, AGG("All Sales") AS m3
FROM model
WHERE Customer.City NOT IN ('London')
GROUP BY ALL
ORDER BY m3 DESC, Product.Name
