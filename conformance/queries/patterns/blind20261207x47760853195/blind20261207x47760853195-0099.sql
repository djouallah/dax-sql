-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 99)
SELECT Account.Account, Employee.Title, AGG("Category Rank By Metric") AS m1
FROM model
GROUP BY ROLLUP(Account.Account, Employee.Title)
