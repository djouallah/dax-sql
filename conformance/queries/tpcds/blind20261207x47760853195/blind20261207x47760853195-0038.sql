-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 38)
SELECT promotion.p_promo_name, item.i_category, item.i_color, AGG("Archive Source Rows") AS m1, AGG("Store Profit % by Item Category") AS m2
FROM model
WHERE store.s_state IN ('TN', 'TX', 'GA')
GROUP BY ALL
