-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 85)
SELECT promotion.p_promo_name, customer_address.ca_state, customer_demographics.cd_education_status, AGG("Catalog Sales Same Period LY") AS m1, AGG("Store Revenue Same Period LY") AS m2, AGG("Store Profit % by Item Category") AS m3
FROM model
WHERE customer_demographics.cd_education_status IS NULL
GROUP BY ALL
