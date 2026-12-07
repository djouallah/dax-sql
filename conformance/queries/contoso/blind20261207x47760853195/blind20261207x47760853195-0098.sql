-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 98)
SELECT Category.Category, Customer.Customer, Date.Quarter, COUNT(DISTINCT CityTarget.Target) AS a1, AGG(Orders) AS m2, SUM(Returns.ReturnQty) AS a3
FROM model
GROUP BY ALL
ORDER BY a3 DESC, Category.Category, Customer.Customer, Date.Quarter
