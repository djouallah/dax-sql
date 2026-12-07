-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 92)
SELECT store.s_city, item.i_category, catalog_page.cp_type, AGG("Archive Source Rows") AS m1, COUNT(DISTINCT catalog_sales.cs_quantity) AS a2, AGG("Store Revenue Same Period LY") AS m3
FROM model
WHERE promotion.p_promo_name = 'n st' AND item.i_brand NOT IN ('amalgcorp #6')
GROUP BY ROLLUP(store.s_city, item.i_category, catalog_page.cp_type)
