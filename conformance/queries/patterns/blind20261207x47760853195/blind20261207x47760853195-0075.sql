-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 75)
-- roles: Bikes
SELECT MIN(ExchangeRate.Rate) AS a1, COUNT(DISTINCT Budget.Budget) AS a2
FROM model
WHERE Employee.Title = 'CEO'
