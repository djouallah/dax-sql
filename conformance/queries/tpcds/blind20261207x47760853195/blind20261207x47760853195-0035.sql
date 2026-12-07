-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 35)
SELECT item.i_color, customer_demographics.cd_education_status, AGG("Store Distinct Customers") AS m1, GROUPING(item.i_color) AS subtotal
FROM model
GROUP BY ROLLUP(item.i_color, customer_demographics.cd_education_status)
