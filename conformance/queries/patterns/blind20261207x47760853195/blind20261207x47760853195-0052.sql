-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 52)
SELECT Employee.Title, Subcategory.Subcategory, Currency.Currency, AGG("Sales By Delivery Date") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, Employee.Title, Subcategory.Subcategory, Currency.Currency
