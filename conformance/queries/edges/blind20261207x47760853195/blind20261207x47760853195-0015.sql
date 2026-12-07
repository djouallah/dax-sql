-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 15)
SELECT Date.Year, Product.Product, StoreProfile.Manager, AGG("Sales PY") AS m1, AGG("Customers No Blank") AS m2, AGG("Total Quantity") AS m3
FROM model
GROUP BY ALL
