-- note: subtotals over the bridge: account type, then account
SELECT Account."Account Type", Account.Account, AGG("Sales Amount") AS sales, GROUPING(Account.Account) AS type_total, GROUPING(Account."Account Type") AS grand_total
FROM model GROUP BY ROLLUP(Account."Account Type", Account.Account)
