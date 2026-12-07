-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 20)
SELECT store.s_city, AGG("Catalog Revenue") AS m1, AGG("Store Revenue YTD") AS m2
FROM model
WHERE ship_mode.sm_type IS NULL AND customer_demographics.cd_education_status <> 'Secondary'
GROUP BY ALL
