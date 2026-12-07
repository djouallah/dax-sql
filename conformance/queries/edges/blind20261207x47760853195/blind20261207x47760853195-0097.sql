-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 97)
SELECT Date.Quarter, AGG("Sales Amount") AS m1
FROM model
WHERE StoreProfile.Format IN ('Flagship', 'Outlet') AND Product.Color = 'Silver'
GROUP BY ALL
