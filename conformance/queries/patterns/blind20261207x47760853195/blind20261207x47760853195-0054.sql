-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 54)
SELECT Product.Brand, Subcategory.Subcategory, AGG("Customers Lost 90d") AS m1, AGG("Avg Order Value") AS m2, AGG("Order Lines") AS m3
FROM model
WHERE Employee.Title IN ('VP Online', 'Director') AND Customer.Gender NOT IN ('M')
GROUP BY ALL
ORDER BY m3 DESC, Product.Brand, Subcategory.Subcategory
