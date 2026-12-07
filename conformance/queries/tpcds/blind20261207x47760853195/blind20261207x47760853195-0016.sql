-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 16)
SELECT customer_demographics.cd_education_status, catalog_page.cp_type, date_dim.d_qoy, SUM(catalog_sales.cs_ext_sales_price) AS a1, AGG("Catalog Sales Same Period LY") AS m2
FROM model
WHERE item.i_brand = 'edupack #2'
GROUP BY ROLLUP(customer_demographics.cd_education_status, catalog_page.cp_type, date_dim.d_qoy)
