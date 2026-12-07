-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 79)
SELECT Employee.Title, Date.Month, Category.Category, AGG("Customers Returning") AS m1, AGG("Segment Customer Count") AS m2, AGG("Segment Customer Sales") AS m3
FROM model
GROUP BY ALL
