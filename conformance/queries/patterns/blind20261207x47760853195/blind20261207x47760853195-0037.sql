-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 37)
SELECT Account."Account Type", Customer.Gender, Date."Fiscal Year", AGG("Sales ISO Week PY") AS m1
FROM model
WHERE Employee.Title = 'VP Online'
GROUP BY ALL
