-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 55)
SELECT Account.Account, Category.Category, Customer.Country, AGG("Subcategory Rank In Scope") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Account.Account, Category.Category, Customer.Country
