-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 78)
-- roles: France
SELECT Customer.Gender, Currency.Currency, Account."Account Type", AGG("Customers To Date") AS m1
FROM model
GROUP BY ALL
HAVING m1 <> 0
