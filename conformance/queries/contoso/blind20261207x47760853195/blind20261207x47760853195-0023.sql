-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 23)
-- note: ordered by every column too (m1): the subtotal row and the blank category row tie on the others, and their order was not the query's to say
SELECT Category.Category, Customer.Customer, AGG("Return Rate") AS m1, AGG("Target Total") AS m2
FROM model
GROUP BY ROLLUP(Category.Category, Customer.Customer)
ORDER BY m2 DESC, Category.Category, Customer.Customer, m1
