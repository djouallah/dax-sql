-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 47)
SELECT date_dim.d_year, promotion.p_promo_name, customer_demographics.cd_education_status, AGG("Catalog Sales YoY") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, date_dim.d_year, promotion.p_promo_name, customer_demographics.cd_education_status
