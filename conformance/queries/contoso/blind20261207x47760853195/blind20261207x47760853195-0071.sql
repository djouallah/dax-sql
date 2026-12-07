-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 71)
-- roles: RedOnly
SELECT Customer.Customer, Customer.City AS Customer_City, CityTarget.City AS CityTarget_City, AGG(Quantity) AS m1
FROM model
GROUP BY ALL
HAVING m1 > 0
ORDER BY m1 DESC, Customer.Customer, Customer.City, CityTarget.City FETCH FIRST 3 ROWS WITH TIES
