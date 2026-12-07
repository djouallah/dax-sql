-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 76)
SELECT Product.Name, AGG("Avg Price") AS m1, AGG("Share of Category") AS m2
FROM model
WHERE Date.Year <> 2024
GROUP BY ROLLUP(Product.Name)
