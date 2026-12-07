-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 43)
-- roles: Bikes
SELECT Product.Brand, AGG("Cumulative Sales Window") AS m1, GROUPING(Product.Brand) AS subtotal
FROM model
WHERE Customer.Gender = 'F' AND Date.Quarter NOT IN (3)
GROUP BY ROLLUP(Product.Brand)
ORDER BY m1 DESC, Product.Brand FETCH FIRST 2 ROWS WITH TIES
