-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 20)
SELECT StoreProfile.Manager, Region.Region, Customer.City, AGG("Sales vs Target") AS m1
FROM model
WHERE StoreProfile.Format <> 'Outlet'
GROUP BY ALL
ORDER BY m1 DESC, StoreProfile.Manager, Region.Region, Customer.City FETCH FIRST 1 ROWS WITH TIES
