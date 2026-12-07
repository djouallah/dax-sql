-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 17)
-- roles: France
SELECT Date.Quarter, Account.Account, AGG("Exchange Rate") AS m1
FROM model
GROUP BY ALL
HAVING m1 >= 0
