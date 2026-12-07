-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 95)
SELECT Currency.Currency, Account."Account Type", Date.Quarter, AGG("Total Quantity") AS m1
FROM model
GROUP BY ROLLUP(Currency.Currency, Account."Account Type", Date.Quarter)
ORDER BY m1 DESC, Currency.Currency, Account."Account Type", Date.Quarter
