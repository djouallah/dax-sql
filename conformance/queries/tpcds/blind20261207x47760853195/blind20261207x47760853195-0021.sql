-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 21)
SELECT customer_demographics.cd_education_status, AGG("Store Revenue YTD") AS m1
FROM model
WHERE customer_demographics.cd_marital_status = 'S' AND item.i_category IS NULL
GROUP BY ALL
