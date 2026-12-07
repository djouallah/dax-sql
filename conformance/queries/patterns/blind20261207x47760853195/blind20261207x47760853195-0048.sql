-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 48)
SELECT Currency.Currency, Account."Account Type", AGG("Sales PY Parallel") AS m1, AGG("Sales Prior Month To Date") AS m2
FROM model
WHERE Date.Year IN (2024)
GROUP BY ALL
