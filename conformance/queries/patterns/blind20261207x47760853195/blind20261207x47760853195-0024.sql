-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 24)
SELECT Subcategory.Subcategory, MAX(Budget.Budget) AS a1, AGG("Inventory Opening Quarter") AS m2, AGG("Sales without Account Bridge") AS m3
FROM model
WHERE Account."Account Type" = 'Single' AND Date.Quarter >= 3
GROUP BY ALL
