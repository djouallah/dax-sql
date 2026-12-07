-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 54)
SELECT Product.Brand, Product.Color, AGG(Customers) AS m1, AGG(Margin) AS m2
FROM model
WHERE Region.Region IN ('Asia Pacific', 'Antarctica') AND Customer.City NOT IN ('München')
GROUP BY ALL
ORDER BY m2 DESC, Product.Brand, Product.Color
