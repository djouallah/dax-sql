-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 67)
-- roles: Paris
SELECT Date.Year, Category.Category, Date.Month, COUNT(DISTINCT Returns.ReturnQty) AS a1
FROM model
WHERE Date.Year >= 2023 AND Customer.City IS NULL
GROUP BY ALL
HAVING a1 >= 0
