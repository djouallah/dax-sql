-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 56)
SELECT customer_demographics.cd_education_status, date_dim.d_year, catalog_page.cp_type, AVG(store_sales.ss_ext_sales_price) AS a1
FROM model
GROUP BY ALL
