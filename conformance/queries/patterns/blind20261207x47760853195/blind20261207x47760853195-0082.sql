-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 82)
SELECT Currency.Currency, Customer.Country, AGG("Sales YoY % DateAdd") AS m1, AGG("Inventory Last Per Product") AS m2, AGG("Inventory Closing Month") AS m3
FROM model
WHERE Employee.Title = 'Director' AND Currency.Currency IS NULL
GROUP BY ROLLUP(Currency.Currency, Customer.Country)
