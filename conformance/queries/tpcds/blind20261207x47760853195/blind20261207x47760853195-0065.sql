-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 65)
SELECT promotion.p_promo_name, item.i_category, customer_demographics.cd_marital_status, AGG("Catalog Net Profit") AS m1, AGG("Archive Files") AS m2, AGG("Catalog Sales YoY") AS m3
FROM model
WHERE store.s_state IN ('TX') AND customer_demographics.cd_education_status IS NULL
GROUP BY ALL
