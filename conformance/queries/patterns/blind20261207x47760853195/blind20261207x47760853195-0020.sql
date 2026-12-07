-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 20)
SELECT Date.Year, Employee.Title, Customer.Gender, AGG("Inventory Closing Fiscal Year") AS m1
FROM model
WHERE Currency.Currency <> 'Euro'
GROUP BY ALL
ORDER BY m1 DESC, Date.Year, Employee.Title, Customer.Gender FETCH FIRST 1 ROWS WITH TIES
