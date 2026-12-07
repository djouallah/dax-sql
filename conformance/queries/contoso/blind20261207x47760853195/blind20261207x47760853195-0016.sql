-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 16)
SELECT Product.Name, AGG("Sales Amount") AS m1, AGG(Customers) AS m2
FROM model
WHERE Category.Category = 'Clothing' AND Product.Name IS NULL
GROUP BY ALL
ORDER BY m1 DESC, Product.Name FETCH FIRST 5 ROWS WITH TIES
