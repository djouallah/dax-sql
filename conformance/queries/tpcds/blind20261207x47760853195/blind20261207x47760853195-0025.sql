-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 25)
SELECT SUM(catalog_sales.cs_quantity) AS a1, AGG("Archive Files") AS m2
FROM model
