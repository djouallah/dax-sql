-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 86)
SELECT date_dim.d_qoy, item.i_brand, item.i_category, AGG("Store Profit % by Item Category") AS m1
FROM model
WHERE item.i_color = 'khaki' AND (date_dim.d_qoy = 2 OR customer_address.ca_state IN ('CA', 'TX'))
GROUP BY ALL
ORDER BY m1 DESC, date_dim.d_qoy, item.i_brand, item.i_category
