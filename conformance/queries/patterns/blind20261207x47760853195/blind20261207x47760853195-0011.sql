-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 11)
SELECT Date.Year, Subcategory.Subcategory, AGG("Pareto Customer Cumulative Sales") AS m1, MAX(Budget.Budget) AS a2, AGG("Orders Active In Period") AS m3
FROM model
WHERE Employee.Title NOT IN ('CEO')
GROUP BY ALL
