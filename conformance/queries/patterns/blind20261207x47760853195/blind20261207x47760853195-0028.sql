-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 28)
SELECT Category.Category, AGG("Sales Delivered via Treatas") AS m1, SUM(Budget.Budget) AS a2, AGG("Product Sales Rank Skip") AS m3
FROM model
WHERE Date."Fiscal Year" IN (2024, 2025)
GROUP BY ALL
