-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 32)
SELECT AGG("Store Net Profit") AS m1
FROM model
WHERE catalog_page.cp_type IN ('bi-annual')
