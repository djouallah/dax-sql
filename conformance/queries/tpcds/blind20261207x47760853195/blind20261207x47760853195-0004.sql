-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 4)
SELECT customer_demographics.cd_education_status, promotion.p_promo_name, AGG("Catalog Sales Quantity") AS m1
FROM model
WHERE item.i_color IN ('olive', 'snow', 'khaki') AND store.s_state = 'TN'
GROUP BY ALL
