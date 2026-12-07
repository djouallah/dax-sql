-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 44)
SELECT Product.Brand AS Product_Brand, Target.Brand AS Target_Brand, Product.Product, AGG(Margin) AS m1
FROM model
WHERE StoreProfile.Manager = 'Dana Whitfield' AND (StoreProfile.Format = 'Outlet' OR Product.Color IN ('Céladon', 'Grey', 'White'))
GROUP BY ALL
