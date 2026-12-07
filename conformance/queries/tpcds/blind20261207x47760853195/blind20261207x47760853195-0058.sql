-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 58)
SELECT date_dim.d_qoy, customer_demographics.cd_education_status, AVG(store_sales.ss_net_profit) AS a1, AGG("Store Distinct Customers") AS m2
FROM model
GROUP BY ALL
ORDER BY m2 DESC, date_dim.d_qoy, customer_demographics.cd_education_status FETCH FIRST 4 ROWS WITH TIES
