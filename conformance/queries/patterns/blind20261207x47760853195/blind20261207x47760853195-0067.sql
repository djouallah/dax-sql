-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 67)
SELECT Subcategory.Subcategory, Customer.Gender, Date.Quarter, AGG("Sales Delivered via Relationship") AS m1, AGG("Budget at Valid Grain") AS m2
FROM model
WHERE Account."Account Type" IS NULL AND Date.Quarter NOT IN (3)
GROUP BY ALL
HAVING m1 <> 0
