-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 93)
SELECT Currency.Currency, AGG("Customer First Purchase") AS m1
FROM model
WHERE Date.Year >= 2024 AND (Date.Year = 2022 OR Employee.Title = 'CEO')
GROUP BY ALL
ORDER BY m1 DESC, Currency.Currency FETCH FIRST 5 ROWS WITH TIES
