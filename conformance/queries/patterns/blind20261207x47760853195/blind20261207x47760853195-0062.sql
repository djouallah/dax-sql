-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 62)
SELECT AGG("Inventory Avg Month End") AS m1, AGG("Cumulative Sales In Selection") AS m2
FROM model
