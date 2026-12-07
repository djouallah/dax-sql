-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 53)
SELECT Date.Quarter, Customer.City, Date.Month, AGG(Returned) AS m1, AGG("Return Rate") AS m2
FROM model
GROUP BY ALL
HAVING m2 > 0
