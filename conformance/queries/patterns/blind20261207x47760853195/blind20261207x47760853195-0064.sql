-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 64)
SELECT Date.Year, AGG("Context Level") AS m1, AGG("Budget at Valid Grain") AS m2, AVG(Budget.Budget) AS a3
FROM model
GROUP BY ALL
