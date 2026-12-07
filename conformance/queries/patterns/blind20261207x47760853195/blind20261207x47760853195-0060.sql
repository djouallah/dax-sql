-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 60)
SELECT Customer.Country, Account."Account Type", Date."Fiscal Year", AGG("Customer Distinct Products") AS m1, AGG("Accounts with Sales Bridge") AS m2, AGG("ABC Product Cumulative %") AS m3
FROM model
GROUP BY Customer.Country, ROLLUP(Account."Account Type", Date."Fiscal Year")
