-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 52)
-- roles: RedOnly
SELECT Category.Category, AGG(Customers) AS m1, SUM(Product.Price) AS a2, AGG("Products Sold") AS m3
FROM model
WHERE Product.Color IN ('Black', 'Blue', 'Red') AND (Customer.Customer = 'Bob' OR Product.Name IS NULL)
GROUP BY ROLLUP(Category.Category)
ORDER BY a2 DESC, Category.Category
