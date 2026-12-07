-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 2)
SELECT Employee.Title, Product.Color, Category.Category, AGG("Budget Allocated by Day") AS m1, AGG("Margin %") AS m2, AGG("Customers Avg Days Between Orders") AS m3
FROM model
WHERE Account.Account = 'Account 09' AND Subcategory.Subcategory = 'Gloves'
GROUP BY ALL
