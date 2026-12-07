-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 70)
SELECT Employee.Title, Date.Year, Category.Category, AGG("Order Lines") AS m1, AGG(Customers) AS m2, AGG("Customer First Purchase") AS m3
FROM model
WHERE Customer.Gender = 'F' AND Subcategory.Subcategory = 'Shorts'
GROUP BY ALL
