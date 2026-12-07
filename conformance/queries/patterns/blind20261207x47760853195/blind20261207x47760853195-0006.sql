-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 6)
SELECT Account.Account, Date.Quarter, MIN(Inventory."On Hand") AS a1, GROUPING(Account.Account) AS subtotal
FROM model
WHERE Date.Quarter NOT IN (3)
GROUP BY ROLLUP(Account.Account, Date.Quarter)
HAVING a1 > 0
ORDER BY a1 DESC, Account.Account, Date.Quarter
