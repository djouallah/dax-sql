-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 84)
SELECT Customer.City, Date."Month Name", AGG("Total Quantity") AS m1, SUM(Sales.Discount) AS a2, AGG("Sales vs Target") AS m3
FROM model
WHERE StoreProfile.Format = 'Outlet' AND Customer.Segment NOT IN ('Wholesale')
GROUP BY ALL
HAVING a2 <> 0
