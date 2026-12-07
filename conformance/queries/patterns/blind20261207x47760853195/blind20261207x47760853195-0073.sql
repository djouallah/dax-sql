-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 73)
SELECT Category.Category, Customer.Country, Date."Fiscal Year", AGG("Sales USD") AS m1, COUNT(DISTINCT Inventory."On Hand") AS a2
FROM model
GROUP BY ALL
ORDER BY a2 DESC, Category.Category, Customer.Country, Date."Fiscal Year"
