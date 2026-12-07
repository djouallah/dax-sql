-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 39)
SELECT AGG("Store Revenue Same Period LY") AS m1
FROM model
WHERE customer_demographics.cd_marital_status <> 'S'
