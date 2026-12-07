-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 3)
SELECT AGG(Customers) AS m1, AGG("Margin %") AS m2
FROM model
WHERE Product.Product IN ('Ångström Gauge', 'Free Sample', ' Spaced Lamp') AND Product.Color NOT IN ('Céladon')
