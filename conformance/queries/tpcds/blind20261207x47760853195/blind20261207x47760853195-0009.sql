-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 9)
SELECT item.i_category, customer_demographics.cd_marital_status, date_dim.d_qoy, AGG("Catalog Sales Quantity") AS m1
FROM model
GROUP BY ALL
