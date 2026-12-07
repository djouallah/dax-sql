-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 12)
SELECT MAX(ExchangeRate.Rate) AS a1
FROM model
WHERE Customer.Country IS NULL
