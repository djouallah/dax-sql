-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 80)
SELECT ship_mode.sm_type, item.i_color, customer_demographics.cd_marital_status, AGG("Catalog Sales YoY") AS m1, AGG("Catalog Sales Same Period LY") AS m2
FROM model
WHERE customer_demographics.cd_marital_status <> 'S' AND item.i_brand IN ('importcorp #7', 'exportcorp #7', 'importcorp #1')
GROUP BY ALL
ORDER BY m1 DESC, ship_mode.sm_type, item.i_color, customer_demographics.cd_marital_status FETCH FIRST 2 ROWS WITH TIES
