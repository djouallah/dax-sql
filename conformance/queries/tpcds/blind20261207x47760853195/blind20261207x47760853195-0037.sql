-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 37)
SELECT customer_demographics.cd_education_status, date_dim.d_qoy, MAX(catalog_sales.cs_quantity) AS a1, AGG("Archive Source Rows") AS m2
FROM model
GROUP BY ALL
ORDER BY a1 DESC, customer_demographics.cd_education_status, date_dim.d_qoy FETCH FIRST 3 ROWS WITH TIES
