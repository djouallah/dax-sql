-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 5)
SELECT AGG("Catalog Sales Quantity") AS m1, SUM(store_sales.ss_ext_sales_price) AS a2
FROM model
WHERE store.s_state <> 'TN' AND (item.i_class = 'dresses' OR customer_demographics.cd_education_status = '4 yr Degree')
