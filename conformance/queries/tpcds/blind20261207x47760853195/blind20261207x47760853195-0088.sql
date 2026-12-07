-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 88)
SELECT AGG("Catalog Sales Quantity") AS m1, SUM(store_sales.ss_quantity) AS a2
FROM model
WHERE customer_demographics.cd_education_status = '2 yr Degree'
