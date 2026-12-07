-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 19)
SELECT Subcategory.Subcategory, AGG(Customers) AS m1
FROM model
WHERE Account.Account IN ('Account 10', 'Account 02', 'Account 18')
GROUP BY ALL
