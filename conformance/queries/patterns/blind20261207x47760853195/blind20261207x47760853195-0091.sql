-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 91)
SELECT Date.Year, Subcategory.Subcategory, Account.Account, COUNT(DISTINCT Budget.Budget) AS a1
FROM model
WHERE Account.Account = 'Account 28'
GROUP BY ALL
