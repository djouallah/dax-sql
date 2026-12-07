-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 60)
SELECT customer_demographics.cd_marital_status, AGG("Store Distinct Customers") AS m1, AGG("Store Revenue YoY") AS m2
FROM model
GROUP BY ALL
ORDER BY m1 DESC, customer_demographics.cd_marital_status
