-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 2)
SELECT Region.Region, Product.Product, Target.Brand, AGG("Target Amount") AS m1, AGG("Total Cost") AS m2, AGG("Customers No Blank") AS m3
FROM model
WHERE Store.Store = 'New York 5th Ave' AND Product.Color = 'Céladon'
GROUP BY ALL
