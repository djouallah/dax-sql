-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 50)
SELECT Employee.Title, Subcategory.Subcategory, Date.Month, AGG("Sales Delivered via Treatas") AS m1
FROM model
WHERE Currency.Currency IS NULL AND Category.Category IS NULL
GROUP BY ALL
ORDER BY m1 DESC, Employee.Title, Subcategory.Subcategory, Date.Month FETCH FIRST 2 ROWS WITH TIES
