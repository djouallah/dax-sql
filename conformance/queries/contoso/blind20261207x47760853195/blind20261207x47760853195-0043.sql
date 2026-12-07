-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 43)
SELECT AGG("Share of Category") AS m1, SUM(Sales.Amount) AS a2
FROM model
WHERE Product.Color IN ('Red', 'Black', 'Blue') AND Category.Category IS NULL
