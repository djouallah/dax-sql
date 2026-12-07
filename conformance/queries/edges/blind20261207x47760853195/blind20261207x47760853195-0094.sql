-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 94)
SELECT Date.Year, StoreProfile.Manager, Customer.City, MAX(Sales.Quantity) AS a1, AGG("Total Quantity") AS m2, AGG(Customers) AS m3
FROM model
GROUP BY ALL
HAVING m2 > 0
ORDER BY m3 DESC, Date.Year, StoreProfile.Manager, Customer.City FETCH FIRST 4 ROWS WITH TIES
