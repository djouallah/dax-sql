-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 1)
SELECT catalog_page.cp_type, customer_demographics.cd_marital_status, store.s_city, AGG("Catalog Sales YoY") AS m1, AGG("Catalog Sales Same Period LY") AS m2, AGG("Catalog Net Profit") AS m3
FROM model
WHERE item.i_color = 'olive'
GROUP BY ALL
