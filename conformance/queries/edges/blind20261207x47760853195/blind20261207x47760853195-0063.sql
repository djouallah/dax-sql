-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 63)
SELECT StoreProfile.Format, Store.Store, AGG("Shipped Amount") AS m1, AGG("Sales YTD") AS m2, AGG(Customers) AS m3
FROM model
GROUP BY ALL
